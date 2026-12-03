import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CmsForm } from "@/components/cms/forms";
import OrderCards from "@/components/cms/OrderCards";
import OrderCustomer from "@/components/cms/OrderCustomer";
import OrderStatus from "@/components/cms/OrderStatus";
import { display } from "@/lib/cms/client";

const order = {
  id: "order-1",
  order_number: "TAS-ORD001",
  customer_name: "Order Recipient",
  customer_phone: "01900000000",
  customer_profile: { image_url: "/pookie.png" },
  status: "pending",
  total_amount: 680,
  created_at: "2026-12-03T12:00:00Z",
};

test("mobile order cards retain the order reference, contact, status, billing and actions", () => {
  const markup = renderToStaticMarkup(
    <OrderCards
      rows={[order]}
      renderActions={(record) => (
        <button type="button" data-order={record.id}>
          Update status
        </button>
      )}
    />,
  );
  assert.match(markup, /<ul aria-label="Orders"[^>]*md:hidden/);
  assert.match(markup, /alt="Customer profile picture"/);
  assert.match(
    markup,
    /<button[^>]*data-order="order-1">Update status<\/button>/,
  );
  for (const text of [
    order.order_number,
    order.customer_name,
    order.customer_phone,
    "Pending",
    display(order.total_amount, "total_amount"),
    display(order.created_at, "created_at"),
  ]) {
    assert.ok(markup.includes(text), `Missing ${text}`);
  }
  assert.doesNotMatch(markup, /<table/);
});

test("CMS order contact shows the profile photo and the saved delivery phone", () => {
  const markup = renderToStaticMarkup(<OrderCustomer order={order} />);
  assert.match(markup, /alt="Customer profile picture"/);
  assert.match(markup, /Order Recipient/);
  assert.match(markup, /01900000000/);
});

test("CMS status labels and admin controls use delivery and cancellation wording", () => {
  const markup = renderToStaticMarkup(
    <>
      <OrderStatus status="pending" />
      <OrderStatus status="not_completed" />
      <OrderStatus status="completed" />
      <QueryClientProvider client={new QueryClient()}>
        <CmsForm
          section="orders"
          row={order}
          busy={false}
          error=""
          onSubmit={() => {}}
          onCancel={() => {}}
        />
      </QueryClientProvider>
    </>,
  );
  assert.match(markup, />Pending</);
  assert.match(markup, />Cancelled</);
  assert.match(markup, />Delivered</);
  assert.match(
    markup,
    /<option value="" disabled="" selected="">Select a status<\/option>/,
  );
  assert.match(markup, /value="completed">Mark delivered/);
  assert.match(markup, /value="not_completed">Cancel order/);
});
