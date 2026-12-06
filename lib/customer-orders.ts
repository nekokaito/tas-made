import { redirect } from "next/navigation";
import { requireCustomer } from "@/lib/auth/customer";
import { AuthError } from "@/lib/auth/http";
import { trackingOrderId } from "@/lib/order-tracking-path";

const PAGE_SIZE = 20;
export async function getCustomerOrders(
  requestedPage?: string,
  requestedOrder?: string,
) {
  const selectedOrder = trackingOrderId(requestedOrder);
  const session = await requireCustomer().catch((error: unknown) => {
    if (error instanceof AuthError && error.status === 401) {
      const login = selectedOrder
        ? `/login?${new URLSearchParams({ next: "orders", order: selectedOrder })}`
        : "/login";
      redirect(login);
    }
    if (error instanceof AuthError) return { error: error.message };
    throw error;
  });
  const parsedPage = Number(requestedPage ?? 1);
  const page =
    Number.isSafeInteger(parsedPage) && parsedPage > 0 && parsedPage <= 100_000
      ? parsedPage
      : 1;
  const query =
    "error" in session
      ? null
      : session.supabase
          .from("orders")
          .select(
            "id,order_number,total_amount,status,status_reason,created_at,updated_at",
          )
          .eq("user_id", session.customer.id);
  const result =
    query &&
    (selectedOrder
      ? await query.eq("id", selectedOrder).limit(1)
      : await query
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE));
  const error =
    "error" in session
      ? session.error
      : result?.error
        ? "We couldn't load your orders. Please try again."
        : null;
  const orders = result?.data?.slice(0, PAGE_SIZE) ?? [];
  const hasMore = (result?.data?.length ?? 0) > PAGE_SIZE;
  const receiptAvailability =
    "error" in session || !orders.length
      ? null
      : await session.supabase.rpc("customer_receiptable_orders", {
          p_ids: orders.map(({ id }) => id),
        });
  if (receiptAvailability?.error)
    console.error("Could not check order receipt availability", {
      code: receiptAvailability.error.code,
    });
  const receiptableIds = new Set(
    receiptAvailability?.data?.map(({ order_id }) => order_id),
  );
  return {
    page,
    selectedOrder,
    orders: orders.map((order) => ({
      ...order,
      receiptAvailable: receiptableIds.has(order.id),
    })),
    error,
    hasMore,
    receiptError: Boolean(receiptAvailability?.error),
  };
}
