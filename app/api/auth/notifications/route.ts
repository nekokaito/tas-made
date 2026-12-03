import { z } from "zod";
import { requireCustomer } from "@/lib/auth/customer";
import { AuthError, authEndpoint, readJson, sameOrigin } from "@/lib/auth/http";

export const dynamic = "force-dynamic";
const filters = z.object({
  view: z.enum(["unread", "history"]).default("unread"),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
});
const clearInput = z
  .object({
    customerId: z.string().uuid(),
    through: z.string().datetime({ offset: true }),
  })
  .strict();

export function GET(request: Request) {
  return authEndpoint(async () => {
    const { customer, supabase } = await requireCustomer();
    const { view, page } = filters.parse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    const size = view === "unread" ? 5 : 10;
    let query = supabase
      .from("notifications")
      .select(
        "id,title,message,is_read,created_at,customRequest:custom_orders!notifications_custom_order_id_fkey(title,product_code,is_product_request,referenceProduct:products!custom_orders_reference_product_id_fkey(product_code))",
        { count: "exact" },
      )
      .eq("user_id", customer.id);
    if (view === "unread") query = query.eq("is_read", false);
    const offset = (page - 1) * size;
    const { data, count, error } = await query
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + size - 1);
    if (error || count === null || !data)
      throw new AuthError(503, "Could not load notifications. Please retry.");
    return {
      customerId: customer.id,
      items: data,
      count,
      hasMore: offset + data.length < count,
    };
  });
}

export function PATCH(request: Request) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const { customer, supabase } = await requireCustomer();
    const { customerId, through } = clearInput.parse(await readJson(request));
    if (customer.id !== customerId)
      throw new AuthError(403, "Your account changed. Please reload.");
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", customer.id)
      .eq("is_read", false)
      .lte("created_at", through);
    if (error)
      throw new AuthError(503, "Could not clear notifications. Please retry.");
    return { customerId };
  });
}
