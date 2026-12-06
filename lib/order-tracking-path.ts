import { z } from "zod";

const orderId = z.string().uuid();

export function trackingOrderId(value: unknown) {
  const parsed = orderId.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function orderTrackingPath(
  value: unknown,
): "/orders" | `/orders?${string}` {
  const order = trackingOrderId(value);
  return order ? `/orders?${new URLSearchParams({ order })}` : "/orders";
}
