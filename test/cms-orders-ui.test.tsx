import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CmsForm } from "@/components/cms/forms";
import { CmsModule } from "@/components/cms/module";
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
    "Not paid",
    display(order.total_amount, "total_amount"),
    display(order.created_at, "created_at"),
  ]) {
    assert.ok(markup.includes(text), `Missing ${text}`);
  }
  assert.doesNotMatch(markup, /<table/);
  assert.doesNotMatch(markup, /\/cms\/payments/);
});

test("order payment states show the transaction and link to its exact payment", () => {
  for (const [status, description] of [
    ["pending", "Awaiting verification"],
    ["verified", "Paid"],
    ["rejected", "Not paid (rejected)"],
  ]) {
    const markup = renderToStaticMarkup(
      <OrderCards
        rows={[
          {
            ...order,
            payment: {
              id: "00000000-0000-4000-8000-000000000003",
              status,
              transaction_id: "TASBKASH01",
            },
          },
        ]}
        renderActions={() => null}
      />,
    );
    assert.ok(markup.includes(`>${description}<`));
    assert.match(markup, />TASBKASH01<\/p>/);
    assert.match(
      markup,
      /href="\/cms\/payments\?record=00000000-0000-4000-8000-000000000003"/,
    );
  }
});

test("CMS order contact shows the profile photo and the saved delivery phone", () => {
  const markup = renderToStaticMarkup(<OrderCustomer order={order} />);
  assert.match(markup, /alt="Customer profile picture"/);
  assert.match(markup, /Order Recipient/);
  assert.match(markup, /01900000000/);
});

test("the CMS offers receipt actions for verified payments on desktop and mobile", () => {
  const key = [
    "cms",
    "orders",
    "q=&status=&sort=newest&page=1&category=&paymentStatus=",
  ];
  const query = new QueryClient();
  for (const status of [undefined, "pending", "rejected", "verified"]) {
    query.setQueryData(key, {
      rows: [{ ...order, payment: status ? { status } : null }],
      total: 1,
      page: 1,
      pageSize: 20,
    });
    const markup = renderToStaticMarkup(
      <QueryClientProvider client={query}>
        <CmsModule section="orders" />
      </QueryClientProvider>,
    );
    assert.match(markup, /TAS-ORD001/);
    assert.equal(
      (markup.match(/aria-label="Download receipt"/g) ?? []).length,
      status === "verified" ? 2 : 0,
    );
  }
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
