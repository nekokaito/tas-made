import { z } from "zod";

export const receiptVerificationMessage =
  "The receipt is available after payment verification.";

const money = z.number().finite().nonnegative();
const provider = z.enum(["bkash", "nagad"]);
const orderSchema = z.object({
  order_number: z.string().min(1),
  created_at: z.string().datetime({ offset: true }),
  customer_name: z.string(),
  customer_email: z.string().nullish(),
  customer_phone: z.string(),
  delivery_address: z.string(),
  subtotal: money,
  discount_amount: money.nullish(),
  delivery_charge: money,
  total_amount: money,
  payment_method: z.object({ provider }).nullish(),
});

const receiptSchema = z.object({
  record: orderSchema,
  related: z.object({
    items: z.array(
      z.object({
        item_name: z.string(),
        quantity: z.number().int().positive(),
        unit_price: money,
        custom_order_id: z.string().nullish(),
        product: z.object({ image_url: z.string().nullish() }).nullish(),
      }),
    ),
    payments: z.array(
      z.object({
        provider,
        transaction_id: z.string().nullish(),
        status: z.enum(["pending", "verified", "rejected"]),
      }),
    ),
  }),
});

export function isVerifiedPayment(payment: unknown) {
  return (
    payment !== null &&
    typeof payment === "object" &&
    "status" in payment &&
    payment.status === "verified"
  );
}

export function readOrderReceipt(detail: unknown) {
  const {
    record: order,
    related: { items, payments },
  } = receiptSchema.parse(detail);
  const payment = payments.find(isVerifiedPayment);
  if (!payment) throw new Error(receiptVerificationMessage);
  return {
    order,
    items,
    paymentMethod: payment.provider === "bkash" ? "bKash" : "Nagad",
    transactionId: payment.transaction_id?.trim() || null,
  };
}

export type OrderReceipt = ReturnType<typeof readOrderReceipt>;
