import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { deliveryRateSettings } from "@/lib/delivery-rates";
import { readDeliveryRates } from "@/lib/delivery-rates-server";
import {
  isVerifiedPayment,
  receiptVerificationMessage,
} from "@/lib/cms/order-receipt";
import type { Json } from "@/types/database";
import { readCmsReels, writeCmsReel } from "@/lib/reels-data";
import { requireAdmin, sameOrigin } from "./auth";
import { checkDatabase, CmsError } from "./errors";
import { readJson } from "./http";
import {
  cleanupProductImage,
  readProductForm,
  uploadProductImage,
} from "./media";
import {
  blockInput,
  categoryInput,
  dateRange,
  orderInput,
  paymentInput,
  paymentMethodInput,
  productInput,
  profileInput,
  quoteInput,
  resourceInput,
  slugify,
  uuid,
  type Resource,
} from "./schemas";

const tables = {
  products: "products",
  categories: "categories",
  users: "users",
  "custom-orders": "custom_orders",
  orders: "orders",
  payments: "payments",
  "payment-methods": "payment_methods",
} as const;
const searchColumns: Record<Resource, string[]> = {
  products: ["name", "product_code"],
  categories: ["name", "slug"],
  users: ["name", "email", "phone"],
  "custom-orders": ["title", "product_code"],
  orders: ["order_number", "customer_name", "customer_phone"],
  payments: ["transaction_id", "sender_number", "receiver_number"],
  "payment-methods": ["account_name", "account_number"],
};
const paginationInput = z.coerce.number().int().min(1);
const orderPaymentFields =
  "id,verified_payment:payments!payments_order_id_fkey(id,status,transaction_id),latest_payment:payments!payments_order_id_fkey(id,status,transaction_id)";

async function readOrderRecords<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{
    data: T[] | null;
    error: { code: string; message: string } | null;
  }>,
) {
  const rows: T[] = [];
  const size = 200;
  for (let start = 0; ; start += size) {
    const { data, error } = await page(start, start + size - 1);
    checkDatabase(error);
    if (!data)
      throw new CmsError(503, "The order records could not be loaded.");
    rows.push(...data);
    if (data.length < size) return rows;
  }
}

export async function getCms(request: Request, path: string[]) {
  const { supabase, admin } = await requireAdmin();
  const receiptRequested =
    path.length === 3 && path[0] === "orders" && path[2] === "receipt";
  if (path.length > 2 && !receiptRequested)
    throw new CmsError(404, "Page not found.");
  if (path[0] === "additional") {
    if (path.length !== 1) throw new CmsError(404, "Page not found.");
    const result = await readDeliveryRates(supabase);
    checkDatabase(result.error);
    return result.data;
  }
  if (path[0] === "reels") {
    if (path.length !== 1) throw new CmsError(404, "Page not found.");
    return readCmsReels(supabase);
  }
  const search = new URL(request.url).searchParams;
  if (path[0] === "profile") return { record: admin };
  if (path[0] === "dashboard" || path[0] === "analytics") {
    let range: { from: string; to: string };
    try {
      range = dateRange(search);
    } catch (error) {
      throw new CmsError(400, (error as Error).message);
    }
    const result = await supabase.rpc("cms_dashboard", {
      p_from: range.from,
      p_to: range.to,
    });
    checkDatabase(result.error);
    return { metrics: result.data, range };
  }
  const resource = resourceInput.parse(path[0]);
  const table = tables[resource];
  if (path[1]) {
    const id = uuid.parse(path[1]);
    const detailQuery =
      resource === "orders"
        ? supabase
            .from("orders")
            .select(
              "*, payment_method:payment_methods!orders_checkout_payment_method_id_fkey(provider)",
            )
        : supabase.from(table).select("*");
    const result = await detailQuery.eq("id", id).maybeSingle();
    checkDatabase(result.error);
    if (!result.data) throw new CmsError(404, "Record not found.");
    const related: Record<string, unknown> = {};
    if (resource === "orders") {
      if (!("user_id" in result.data))
        throw new CmsError(503, "The order could not be loaded.");
      const [items, payments, customer] = await Promise.all([
        readOrderRecords((from, to) =>
          supabase
            .from("order_items")
            .select("*, product:products(image_url)")
            .eq("order_id", id)
            .order("id")
            .range(from, to),
        ),
        readOrderRecords((from, to) =>
          supabase
            .from("payments")
            .select("*")
            .eq("order_id", id)
            .order("created_at", { ascending: false })
            .order("id")
            .range(from, to),
        ),
        supabase
          .from("users")
          .select("image_url")
          .eq("id", result.data.user_id)
          .maybeSingle(),
      ]);
      checkDatabase(customer.error);
      if (receiptRequested && !payments.some(isVerifiedPayment))
        throw new CmsError(409, receiptVerificationMessage);
      related.items = items;
      related.payments = payments;
      related.customer = customer.data;
    }
    if (resource === "users") {
      const [orders, requests] = await Promise.all([
        supabase
          .from("orders")
          .select("*")
          .eq("user_id", id)
          .order("created_at", { ascending: false })
          .limit(20),
        supabase
          .from("custom_orders")
          .select("*")
          .eq("user_id", id)
          .order("created_at", { ascending: false })
          .limit(20),
      ]);
      checkDatabase(orders.error);
      checkDatabase(requests.error);
      related.orders = orders.data;
      related.requests = requests.data;
    }
    if (
      resource === "payments" &&
      "order_id" in result.data &&
      result.data.order_id
    ) {
      const order = await supabase
        .from("orders")
        .select("*")
        .eq("id", result.data.order_id)
        .single();
      checkDatabase(order.error);
      related.order = order.data;
      if (order.data) {
        const customer = await supabase
          .from("users")
          .select("name,image_url")
          .eq("id", order.data.user_id)
          .maybeSingle();
        checkDatabase(customer.error);
        related.customer = customer.data;
      }
    }
    if (resource === "custom-orders") {
      const item = await supabase
        .from("custom_orders")
        .select("user_id,reference_product_id")
        .eq("id", id)
        .single();
      checkDatabase(item.error);
      const user = await supabase
        .from("users")
        .select("id,name,email,phone,image_url")
        .eq("id", item.data!.user_id)
        .single();
      checkDatabase(user.error);
      related.customer = user.data;
      if (item.data!.reference_product_id) {
        const product = await supabase
          .from("products")
          .select("product_code,name,image_url")
          .eq("id", item.data!.reference_product_id)
          .maybeSingle();
        checkDatabase(product.error);
        related.product = product.data;
      }
    }
    // Never send persisted private delivery references to the browser.
    if ("reference_image_url" in result.data)
      result.data.reference_image_url = null;
    return { record: result.data, related };
  }
  const page = paginationInput.max(100000).parse(search.get("page") || 1);
  const pageSize = paginationInput.max(100).parse(search.get("pageSize") || 20);
  const q = (search.get("q") || "")
    .slice(0, 100)
    .replace(/[^\p{L}\p{N}\s@._-]/gu, "")
    .trim();
  const orderNumber =
    resource === "orders" ? search.get("orderNumber")?.trim() : undefined;
  const status = search.get("status");
  const sort = search.get("sort") || "newest";
  const sortColumn =
    resource === "products" && sort === "price"
      ? "price"
      : sort === "name" &&
          ["products", "categories", "users"].includes(resource)
        ? "name"
        : "created_at";
  const paymentStatus =
    resource === "orders" ? search.get("paymentStatus") : null;
  const source = paymentStatus
    ? supabase
        .rpc(
          "cms_filter_orders",
          {
            p_verified:
              z.enum(["verified", "unverified"]).parse(paymentStatus) ===
              "verified",
          },
          { count: "exact" },
        )
        .select("*")
    : resource === "custom-orders"
      ? supabase
          .from("custom_orders")
          .select(
            "*,customer:users!custom_orders_user_id_fkey(id,name,email,phone,image_url),reference_product:products!custom_orders_reference_product_id_fkey(product_code,name,image_url)",
            { count: "exact" },
          )
      : resource === "payments"
        ? supabase
            .from("payments")
            .select(
              "*,order:orders!payments_order_id_fkey(order_number,customer:users!orders_user_id_fkey(name,image_url))",
              { count: "exact" },
            )
        : supabase.from(table).select("*", { count: "exact" });
  let query = source
    .order(sortColumn, {
      ascending: sort === "oldest" || sort === "name" || sort === "price",
    })
    .order("id", { ascending: true });
  const requestKind = search.get("kind");
  if (resource === "custom-orders" && requestKind !== null) {
    const kind = z.enum(["custom", "product"]).parse(requestKind);
    query = query.filter("is_product_request", "eq", kind === "product");
  }
  if (orderNumber) {
    query = query.filter("order_number", "eq", orderNumber);
  } else if (q) {
    const terms = searchColumns[resource].map(
      (column) => `${column}.ilike.%${q}%`,
    );
    if (resource === "products") terms.push(`tags.cs.{"${q}"}`);
    if (resource === "custom-orders" && /^TAS-PR[0-9]{3,}$/i.test(q)) {
      const product = await supabase
        .from("products")
        .select("id")
        .eq("product_code", q.toUpperCase())
        .maybeSingle();
      checkDatabase(product.error);
      if (product.data)
        terms.push(
          `and(is_product_request.eq.true,reference_product_id.eq.${product.data.id})`,
        );
    }
    query = query.or(terms.join(","));
  }
  if (status) {
    if (resource === "products") {
      if (status === "active" || status === "archived")
        query = query.filter("is_active", "eq", status === "active");
      else if (status === "bestseller")
        query = query.filter("bestseller", "eq", true);
      else if (status === "out_of_stock")
        query = query.filter("stock", "eq", 0);
      else if (status === "in_stock") query = query.gt("stock", 0);
      else throw new CmsError(400, "Invalid filter.");
    } else if (resource === "users")
      query = query.filter(
        "is_blocked",
        "eq",
        z.enum(["blocked", "active"]).parse(status) === "blocked",
      );
    else if (resource === "payment-methods")
      query = query.filter(
        "is_active",
        "eq",
        z.enum(["active", "inactive"]).parse(status) === "active",
      );
    else if (["orders", "payments", "custom-orders"].includes(resource))
      query = query.filter("status", "eq", status);
  }
  if (resource === "products" && search.get("category"))
    query = query.filter(
      "category_id",
      "eq",
      uuid.parse(search.get("category")),
    );
  if (resource === "orders" && search.get("user"))
    query = query.filter("user_id", "eq", uuid.parse(search.get("user")));
  if (search.get("from") || search.get("to")) {
    let range: { from: string; to: string };
    try {
      range = dateRange(search);
    } catch (error) {
      throw new CmsError(400, (error as Error).message);
    }
    query = query.gte("created_at", range.from).lt("created_at", range.to);
  }
  const batchSize = resource === "custom-orders" ? 500 : pageSize;
  const offset = resource === "custom-orders" ? 0 : (page - 1) * pageSize;
  const result = await query.range(offset, offset + batchSize - 1);
  checkDatabase(result.error);
  if (resource === "custom-orders" && !result.data)
    throw new CmsError(503, "Custom requests could not be loaded.");
  const records: Record<string, Json | undefined>[] = result.data ?? [];
  if (resource === "custom-orders") {
    let lastBatchSize = records.length;
    for (
      let start = batchSize;
      lastBatchSize === batchSize;
      start += batchSize
    ) {
      const batch = await query.range(start, start + batchSize - 1);
      checkDatabase(batch.error);
      if (!batch.data)
        throw new CmsError(503, "Custom requests could not be loaded.");
      records.push(...batch.data);
      lastBatchSize = batch.data.length;
    }
  }
  // Both the regular order list and the payment-filtered RPC return order rows.
  const customerIds =
    resource === "orders"
      ? [
          ...new Set(
            records.flatMap(({ user_id }) =>
              typeof user_id === "string" ? [user_id] : [],
            ),
          ),
        ]
      : [];
  const orderIds =
    resource === "orders"
      ? records.flatMap(({ id }) => (typeof id === "string" ? [id] : []))
      : [];
  const [customers, orderPayments] = await Promise.all([
    customerIds.length
      ? supabase.from("users").select("id,image_url").in("id", customerIds)
      : null,
    orderIds.length
      ? supabase
          .from("orders")
          .select(orderPaymentFields)
          .in("id", orderIds)
          .eq("verified_payment.status", "verified")
          .limit(1, { referencedTable: "verified_payment" })
          .order("created_at", {
            ascending: false,
            referencedTable: "latest_payment",
          })
          .order("id", { referencedTable: "latest_payment" })
          .limit(1, { referencedTable: "latest_payment" })
      : null,
  ]);
  checkDatabase(customers?.error ?? null);
  checkDatabase(orderPayments?.error ?? null);
  const customerProfiles = new Map(
    customers?.data?.map(({ id, image_url }) => [id, { image_url }]),
  );
  const paymentsByOrder = new Map(
    orderPayments?.data?.map(({ id, verified_payment, latest_payment }) => [
      id,
      verified_payment[0] ?? latest_payment[0] ?? null,
    ]),
  );
  const rows = records.map((row) => {
    if ("reference_image_url" in row) row.reference_image_url = null;
    if (resource === "orders") {
      return {
        ...row,
        payment:
          typeof row.id === "string"
            ? (paymentsByOrder.get(row.id) ?? null)
            : null,
        customer_profile:
          typeof row.user_id === "string"
            ? (customerProfiles.get(row.user_id) ?? null)
            : null,
      };
    }
    if (resource === "payments") {
      const { order, ...payment } = row;
      const purchase =
        order && typeof order === "object" && !Array.isArray(order)
          ? order
          : null;
      return {
        ...payment,
        order_number: purchase?.order_number ?? null,
        sender_profile: purchase?.customer ?? null,
      };
    }
    return row;
  });
  return {
    rows,
    total: resource === "custom-orders" ? rows.length : result.count,
    page,
    pageSize,
  };
}

export async function writeCms(request: Request, path: string[]) {
  if (!sameOrigin(request)) throw new CmsError(403, "Invalid request origin.");
  const { supabase, admin } = await requireAdmin();
  if (path.length > 2) throw new CmsError(404, "Page not found.");
  if (path[0] === "additional") {
    if (path.length !== 1) throw new CmsError(404, "Page not found.");
    if (request.method !== "PATCH")
      throw new CmsError(405, "This operation is not supported.");
    const { inside, outside, version } = deliveryRateSettings.parse(
      await readJson(request),
    );
    const result = await supabase
      .rpc("cms_save_delivery_rates", {
        p_inside: inside,
        p_outside: outside,
        p_expected_version: version,
      })
      .single();
    if (result.error?.code === "40001")
      throw new CmsError(409, result.error.message);
    checkDatabase(result.error);
    return result.data;
  }
  const id = path[1] ? uuid.parse(path[1]) : null;
  if (path[0] === "reels") return writeCmsReel(supabase, request, id);
  if (request.method === "DELETE") {
    if (path[0] !== "categories" || !id)
      throw new CmsError(
        405,
        "Archive records rather than deleting their history.",
      );
    const result = await supabase.rpc("cms_delete_category", { p_id: id });
    checkDatabase(result.error);
    return { ok: true };
  }
  if (path[0] === "products") {
    const form = await readProductForm(request);
    const input = productInput.parse(form.data);
    if (!id && !form.image) throw new CmsError(400, "Choose a product image.");
    let oldImage: string | null = null;
    if (id) {
      const current = await supabase
        .from("products")
        .select("image_public_id,updated_at")
        .eq("id", id)
        .maybeSingle();
      checkDatabase(current.error);
      if (!current.data) throw new CmsError(404, "Product not found.");
      if (current.data.updated_at !== input.updated_at)
        throw new CmsError(409, "Product changed. Reload and retry.");
      oldImage = current.data.image_public_id;
    }
    const asset = form.image ? await uploadProductImage(form.image) : null;
    const { updated_at, ...data } = input;
    const result = await supabase.rpc("cms_save_product", {
      p_id: id,
      p_expected: updated_at || null,
      p_data: {
        ...data,
        slug: `${slugify(input.name) || "product"}-${randomUUID().slice(0, 8)}`,
        ...(asset
          ? { image_url: asset.secure_url, image_public_id: asset.public_id }
          : {}),
      },
    });
    if (result.error) {
      if (asset) await cleanupProductImage(supabase, asset.public_id);
      checkDatabase(result.error);
    }
    if (asset && oldImage) await cleanupProductImage(supabase, oldImage);
    return { id: result.data };
  }
  const body = await readJson(request);
  if (path[0] === "categories") {
    const input = categoryInput.parse(body);
    const result = await supabase.rpc("cms_save_category", {
      p_id: id,
      p_name: input.name,
      p_slug: input.slug,
    });
    checkDatabase(result.error);
    return { id: result.data };
  }
  if (path[0] === "payment-methods") {
    const input = paymentMethodInput.parse(body);
    const result = await supabase.rpc("cms_save_payment_method", {
      p_id: id,
      p_provider: input.provider,
      p_name: input.account_name,
      p_number: input.account_number,
      p_type: input.account_type,
      p_active: input.is_active,
    });
    checkDatabase(result.error);
    return { id: result.data };
  }
  if (path[0] === "profile") {
    const input = profileInput.parse(body);
    const result = await supabase
      .from("admins")
      .update(input)
      .eq("id", admin.id)
      .select("id")
      .single();
    checkDatabase(result.error);
    return { id: admin.id };
  }
  if (!id) throw new CmsError(400, "Select a record.");
  switch (path[0]) {
    case "users": {
      const input = blockInput.parse(body);
      const result = await supabase.rpc("cms_block_customer", {
        p_id: id,
        p_blocked: input.is_blocked,
        p_reason: input.reason,
      });
      checkDatabase(result.error);
      break;
    }
    case "custom-orders": {
      const input = quoteInput.parse(body);
      const result = await supabase.rpc("cms_review_request", {
        p_id: id,
        p_status: input.status,
        p_price: input.quoted_price,
        p_note: input.admin_note,
      });
      checkDatabase(result.error);
      break;
    }
    case "orders": {
      const input = orderInput.parse(body);
      const result = await supabase.rpc("cms_set_order_status", {
        p_id: id,
        p_status: input.status,
        p_reason: input.reason,
      });
      if (
        result.error?.code === "23514" &&
        result.error.message === "Full verified payment is required"
      )
        throw new CmsError(
          409,
          "Verify the full payment before marking the order delivered.",
        );
      checkDatabase(result.error);
      break;
    }
    case "payments": {
      const input = paymentInput.parse(body);
      const result = await supabase.rpc("cms_review_payment", {
        p_id: id,
        p_status: input.status,
        p_reason: input.reason,
      });
      checkDatabase(result.error);
      break;
    }
    default:
      throw new CmsError(405, "This operation is not supported.");
  }
  return { ok: true };
}
