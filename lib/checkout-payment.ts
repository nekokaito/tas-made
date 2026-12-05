import { z } from "zod";
import { deliveryDetails } from "@/lib/checkout";

export const checkoutId = z.string().uuid();

export function checkoutReturnPath(
  order: unknown,
  attempt: unknown,
): "/checkout" | `/checkout?${string}` {
  const confirmed = checkoutId.safeParse(order);
  if (confirmed.success) return `/checkout?order=${confirmed.data}`;
  const pending = checkoutId.safeParse(attempt);
  return pending.success ? `/checkout?attempt=${pending.data}` : "/checkout";
}

const checkoutItem = z
  .object({
    product_id: checkoutId.optional(),
    custom_order_id: checkoutId.optional(),
    quantity: z.number().int().positive().max(2147483647),
  })
  .strict()
  .refine(
    (item) =>
      item.custom_order_id
        ? item.product_id === undefined && item.quantity === 1
        : item.product_id !== undefined,
    "Check the items in your bag.",
  );

export const checkoutStart = z
  .object({
    id: checkoutId,
    delivery: deliveryDetails,
    items: z.array(checkoutItem).min(1).max(100),
    total: z.number().positive().max(99999999.99),
  })
  .strict();

export const checkoutPayment = z
  .object({
    id: checkoutId,
    sender: z
      .string()
      .trim()
      .regex(
        /^01[3-9][0-9]{8}$/,
        "Enter the 11-digit bKash number you paid from.",
      ),
    transaction: z
      .string()
      .trim()
      .regex(/^[a-z0-9]{1,100}$/i, "Enter the bKash transaction ID.")
      .toUpperCase(),
  })
  .strict();

const checkoutOrder = z.object({
  id: checkoutId,
  reference: z.string().nullable(),
  status: z.enum(["draft", "pending", "completed", "not_completed"]),
  subtotal: z.number(),
  delivery: z.number(),
  total: z.number(),
  account: z.object({
    name: z.string(),
    number: z.string(),
    type: z.enum(["merchant", "business", "personal"]),
    active: z.boolean(),
  }),
  payment: z
    .object({
      status: z.enum(["pending", "verified", "rejected"]),
      reason: z.string().nullable(),
    })
    .nullable(),
  items: z.array(
    z.object({
      productId: checkoutId.nullable(),
      customOrderId: checkoutId.nullable(),
      name: z.string(),
      price: z.number(),
      quantity: z.number(),
    }),
  ),
});

export type CheckoutOrder = z.infer<typeof checkoutOrder>;
export const parseCheckoutOrder = (data: unknown) =>
  checkoutOrder.safeParse(data);

const currency = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
export const formatCheckoutPrice = (amount: number) =>
  `৳${currency.format(amount)}`;
