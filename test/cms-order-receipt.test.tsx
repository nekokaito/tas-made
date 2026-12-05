import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import DownloadReceiptButton from "@/components/orders/DownloadReceiptButton";
import { readOrderReceipt } from "@/lib/cms/order-receipt";
import { a4ImagePdf } from "@/lib/cms/receipt-pdf-file";

const order = {
  id: "order",
  order_number: "TAS-ORD001",
  status: "pending",
  created_at: "2026-12-03T12:00:00Z",
  customer_name: "Order Recipient",
  customer_email: "order-email@example.invalid",
  customer_phone: "01900000000",
  delivery_address: "12 Example Road\nধানমন্ডি, ঢাকা",
  subtotal: 200,
  delivery_charge: 80,
  total_amount: 280,
};
const item = { item_name: "Crochet Bear", quantity: 2, unit_price: 100 };
const payment = {
  id: "payment",
  provider: "bkash",
  receiver_number: "01700000000",
  sender_number: "01800000000",
  amount: 280,
  transaction_id: "TXN123",
  created_at: "2026-12-03T12:02:00Z",
};

test("the receipt keeps the saved customer details, billed items, totals and bKash ID", () => {
  const pending = { ...payment, status: "pending" };
  const confirmed = {
    ...payment,
    status: "verified",
    transaction_id: "VERIFIED123",
  };
  const rejected = { ...payment, status: "rejected" };
  const nagad = { ...confirmed, provider: "nagad", transaction_id: "NAGAD123" };
  const read = (payments: unknown[]) =>
    readOrderReceipt({ record: order, related: { items: [item], payments } });

  assert.deepEqual(read([pending, confirmed, nagad]), {
    order: {
      created_at: order.created_at,
      subtotal: order.subtotal,
      order_number: order.order_number,
      customer_name: order.customer_name,
      customer_email: order.customer_email,
      customer_phone: order.customer_phone,
      delivery_address: order.delivery_address,
      delivery_charge: 80,
      total_amount: 280,
    },
    items: [item],
    paymentMethod: "bKash",
    transactionId: "VERIFIED123",
  });
  assert.equal(read([pending, nagad]).transactionId, "NAGAD123");
  for (const payments of [[rejected], [pending], []])
    assert.throws(() => read(payments), /available after payment verification/);
  assert.equal(read([nagad]).paymentMethod, "Nagad");
  const discounted = readOrderReceipt({
    record: {
      ...order,
      discount_amount: 20,
      total_amount: 260,
      payment_method: { provider: "bkash" },
    },
    related: {
      items: [
        { ...item, product: { image_url: "/bear.png" } },
        { ...item, custom_order_id: "custom" },
      ],
      payments: [confirmed],
    },
  });
  assert.equal(discounted.order.discount_amount, 20);
  assert.equal(discounted.order.total_amount, 260);
  assert.equal(discounted.paymentMethod, "bKash");
  assert.deepEqual(
    discounted.items.map((i) => i.product?.image_url),
    ["/bear.png", undefined],
  );
  assert.equal(
    readOrderReceipt({
      record: { ...order, customer_email: null },
      related: { items: [item], payments: [confirmed] },
    }).order.customer_email,
    null,
  );
  assert.throws(() =>
    readOrderReceipt({ record: order, related: { items: [] } }),
  );
});

test("customer and CMS receipt buttons both render as standalone actions", () => {
  for (const scope of ["customer", "cms"] as const) {
    const markup = renderToStaticMarkup(
      <DownloadReceiptButton orderId={order.id} scope={scope} />,
    );
    assert.match(markup, /Download receipt/);
    assert.doesNotMatch(markup, /<h[1-6]|role="dialog"/);
  }
});

test("the PDF writer emits A4 pages with correct byte offsets for binary images", async () => {
  const image = new Blob([Uint8Array.from([255, 216, 255, 217])]);
  const pdf = a4ImagePdf(
    Array.from({ length: 2 }, () => ({ image, width: 100, height: 100 })),
  );
  const bytes = Buffer.from(await pdf.arrayBuffer());
  const source = bytes.toString("latin1");
  assert.equal(pdf.type, "application/pdf");
  assert.equal(source.match(/\/MediaBox \[0 0 595\.276 841\.89\]/g)?.length, 2);
  assert.match(source, /\/Count 2/);
  const xref = Number(/startxref\n(\d+)/.exec(source)?.[1]);
  assert.equal(source.slice(xref, xref + 4), "xref");
  for (const [index, match] of [
    ...source.matchAll(/^(\d{10}) 00000 n /gm),
  ].entries()) {
    assert.ok(source.slice(Number(match[1])).startsWith(`${index + 1} 0 obj`));
  }
});
