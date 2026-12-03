import { z } from "zod";

const money = z.number().finite().nonnegative();
const orderSchema = z.object({
  order_number: z.string().min(1),
  customer_name: z.string(),
  customer_email: z.string().nullish(),
  customer_phone: z.string(),
  delivery_address: z.string(),
  delivery_charge: money,
  total_amount: money,
});

const itemsSchema = z.array(
  z.object({
    item_name: z.string(),
    quantity: z.number().int().positive(),
    unit_price: money,
  }),
);

const paymentsSchema = z.array(
  z.object({
    provider: z.string(),
    transaction_id: z.string(),
    status: z.enum(["pending", "verified", "rejected"]),
  }),
);

const receiptSchema = z.object({
  record: orderSchema,
  related: z.object({ items: itemsSchema, payments: paymentsSchema }),
});

export function readOrderReceipt(detail: unknown) {
  const {
    record: order,
    related: { items, payments },
  } = receiptSchema.parse(detail);
  const bkash = payments.filter((payment) => payment.provider === "bkash");
  const payment =
    bkash.find(({ status }) => status === "verified") ??
    bkash.find(({ status }) => status === "pending");
  return { order, items, transactionId: payment?.transaction_id ?? null };
}

export type OrderReceipt = ReturnType<typeof readOrderReceipt>;
