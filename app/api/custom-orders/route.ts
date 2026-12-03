import { z } from "zod";
import { requireCustomer } from "@/lib/auth/customer";
import { AuthError, authEndpoint, readJson, sameOrigin } from "@/lib/auth/http";
import {
  customRequestInput,
  customRequestDecision,
} from "@/lib/custom-request-input";
import {
  cleanupRequestImage,
  REQUEST_IMAGE_PREVIEWS,
} from "@/lib/custom-request-media";
import { readImageForm, uploadImage } from "@/lib/media";
import type { Database } from "@/types/database";
import { isCustomProductCode } from "@/lib/custom-orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const selection =
  "id,product_code,title,description,reference_product_id,is_product_request,quoted_price,admin_note,created_at,accepted_at,status,reference_image_public_id";
const productRequestInput = z.object({ productId: z.string().uuid() }).strict();

function publicRequest(
  row: Pick<
    Database["public"]["Tables"]["custom_orders"]["Row"],
    | "id"
    | "product_code"
    | "title"
    | "description"
    | "reference_product_id"
    | "is_product_request"
    | "quoted_price"
    | "admin_note"
    | "created_at"
    | "accepted_at"
    | "status"
    | "reference_image_public_id"
  >,
) {
  const { reference_image_public_id, ...order } = row;
  return { ...order, hasImage: !!reference_image_public_id };
}

function checkError(error: { code: string } | null) {
  if (!error) return;
  if (error.code === "42501")
    throw new AuthError(403, "Your account cannot perform this action.");
  if (error.code === "P0002")
    throw new AuthError(
      404,
      "The request or reference product is unavailable.",
    );
  if (error.code === "40001" || error.code === "23505")
    throw new AuthError(
      409,
      "This request changed. Refresh before trying again.",
    );
  if (error.code === "23514")
    throw new AuthError(400, "Check your request details and current status.");
  throw new AuthError(503, "Custom requests are unavailable. Please retry.");
}

export async function GET(request: Request) {
  return authEndpoint(async () => {
    const { supabase, customer } = await requireCustomer();
    const search = new URL(request.url).searchParams;
    const productCode = search.get("request");
    const productId = search.get("product");
    if (productCode !== null && productId !== null)
      throw new AuthError(400, "Choose one request filter.");
    if (productId !== null) {
      const input = productRequestInput.parse({ productId });
      const result = await supabase
        .from("custom_orders")
        .select(selection)
        .eq("user_id", customer.id)
        .eq("reference_product_id", input.productId)
        .eq("is_product_request", true)
        .in("status", ["pending", "quoted", "accepted"])
        .maybeSingle();
      checkError(result.error);
      return {
        customerId: customer.id,
        orders: result.data ? [publicRequest(result.data)] : [],
      };
    }
    if (productCode !== null) {
      if (!isCustomProductCode(productCode))
        throw new AuthError(400, "Invalid custom product ID.");
      const result = await supabase
        .from("custom_orders")
        .select(selection)
        .eq("user_id", customer.id)
        .eq("product_code", productCode)
        .maybeSingle();
      checkError(result.error);
      return {
        customerId: customer.id,
        orders: result.data ? [publicRequest(result.data)] : [],
      };
    }
    const orders = [];
    const batchSize = 500;
    for (let offset = 0; ; offset += batchSize) {
      const result = await supabase
        .from("custom_orders")
        .select(selection)
        .eq("user_id", customer.id)
        .order("created_at", { ascending: false })
        .order("id")
        .range(offset, offset + batchSize - 1);
      checkError(result.error);
      if (!result.data)
        throw new AuthError(503, "Requests could not be loaded.");
      orders.push(...result.data.map(publicRequest));
      if (result.data.length < batchSize) break;
    }
    return {
      customerId: customer.id,
      orders,
    };
  });
}

export async function POST(request: Request) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const { supabase, customer } = await requireCustomer();
    const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (contentType === "application/json") {
      const input = productRequestInput.parse(await readJson(request));
      const created = await supabase.rpc("customer_request_product", {
        p_product_id: input.productId,
      });
      if (created.error?.code === "P0001")
        throw new AuthError(
          409,
          "This product is back in stock. You can add it to your bag.",
        );
      checkError(created.error);
      if (!created.data)
        throw new AuthError(503, "Product request could not be saved. Please retry.");
      const saved = await supabase
        .from("custom_orders")
        .select(selection)
        .eq("id", created.data)
        .eq("user_id", customer.id)
        .single();
      checkError(saved.error);
      if (!saved.data)
        throw new AuthError(503, "Request could not be loaded. Please retry.");
      return { customerId: customer.id, order: publicRequest(saved.data) };
    }
    const form = await readImageForm(request);
    if (
      form.getAll("data").length !== 1 ||
      form.getAll("image").length > 1 ||
      [...form.keys()].some((key) => key !== "data" && key !== "image")
    )
      throw new AuthError(400, "Invalid request fields.");
    const input = customRequestInput.parse(
      JSON.parse(String(form.get("data"))),
    );
    const file = form.get("image");
    if (!(file instanceof File) || !file.size)
      throw new AuthError(
        400,
        "Add a reference picture before sending your request.",
      );
    const previous = await supabase
      .from("custom_orders")
      .select(selection)
      .eq("id", input.id)
      .eq("user_id", customer.id)
      .maybeSingle();
    checkError(previous.error);
    if (previous.data) {
      if (
        previous.data.title !== input.title ||
        previous.data.description !== input.description ||
        previous.data.reference_product_id !== input.referenceProductId ||
        !!previous.data.reference_image_public_id !== !!file
      )
        throw new AuthError(
          409,
          "This request was already submitted. Start a new request to change the details.",
        );
      return { customerId: customer.id, order: publicRequest(previous.data) };
    }
    if (input.referenceProductId) {
      const product = await supabase
        .from("products")
        .select("id")
        .eq("id", input.referenceProductId)
        .eq("is_active", true)
        .maybeSingle();
      checkError(product.error);
      if (!product.data)
        throw new AuthError(404, "Reference product unavailable.");
    }
    const publicId = `tasmade/custom-orders/${customer.id}/${input.id}`;
    let uploadedPublicId: string | null = null;
    try {
      const asset = await uploadImage(file, publicId, {
        type: "authenticated",
        eager: [
          REQUEST_IMAGE_PREVIEWS.thumbnail,
          REQUEST_IMAGE_PREVIEWS.preview,
        ],
      });
      if (asset.public_id !== publicId) {
        console.error("Custom reference upload ownership mismatch", {
          requestId: input.id,
        });
        throw new AuthError(
          502,
          "Reference image could not be saved. Please retry.",
        );
      }
      uploadedPublicId = asset.public_id;
      const result = await supabase.rpc("customer_submit_request", {
        p_id: input.id,
        p_title: input.title,
        p_description: input.description,
        p_reference_product_id: input.referenceProductId,
        p_image_public_id: uploadedPublicId,
      });
      checkError(result.error);
      const saved = await supabase
        .from("custom_orders")
        .select(selection)
        .eq("id", input.id)
        .eq("user_id", customer.id)
        .single();
      checkError(saved.error);
      if (!saved.data)
        throw new AuthError(503, "Request could not be loaded. Please retry.");
      return { customerId: customer.id, order: publicRequest(saved.data) };
    } catch (error) {
      if (uploadedPublicId)
        await cleanupRequestImage(
          supabase,
          customer.id,
          input.id,
          uploadedPublicId,
        );
      throw error;
    }
  });
}

export async function PATCH(request: Request) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const { supabase, customer } = await requireCustomer();
    const input = customRequestDecision.parse(await readJson(request));
    const result = await supabase.rpc("customer_review_quote", {
      p_id: input.id,
      p_status: input.status,
    });
    checkError(result.error);
    const saved = await supabase
      .from("custom_orders")
      .select(selection)
      .eq("id", input.id)
      .eq("user_id", customer.id)
      .single();
    checkError(saved.error);
    if (!saved.data)
      throw new AuthError(503, "Request could not be loaded. Please refresh.");
    return { customerId: customer.id, order: publicRequest(saved.data) };
  });
}
