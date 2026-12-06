import { beforeEach, expect, mock, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";

mock.module("server-only", () => ({}));
const { AuthError } = await import("../lib/auth/http");

let authError = null;
let databaseError = false;
let filters = [];
let ranges = [];
let receiptableIds = [];
const order = {
  id: "order-1",
  order_number: "TAS-001",
  total_amount: 450,
  status: "pending",
  status_reason: null,
  checkout_payment_method_id: "payment-method-1",
  created_at: "2026-11-30T00:00:00Z",
  updated_at: "2026-11-30T01:00:00Z",
};
let rows = [order];
const query = {
  select: () => query,
  eq: (...args) => {
    filters.push(args);
    return query;
  },
  order: () => query,
  limit: async () => ({
    data: rows.filter(({ id }) => id === filters.at(-1)[1]),
    error: null,
  }),
  range: async (...args) => {
    ranges.push(args);
    return {
      data: databaseError ? null : rows,
      error: databaseError ? { message: "private database detail" } : null,
    };
  },
};
mock.module("../lib/auth/customer", () => ({
  requireCustomer: async () => {
    if (authError) throw authError;
    return {
      customer: { id: "customer-1" },
      supabase: {
        from: (table) => {
          expect(table).toBe("orders");
          return query;
        },
        rpc: async (name, { p_ids }) => {
          expect(name).toBe("customer_receiptable_orders");
          return {
            data: p_ids
              .filter((id) => receiptableIds.includes(id))
              .map((id) => ({ order_id: id })),
            error: null,
          };
        },
      },
    };
  },
}));
mock.module("next/navigation", () => ({
  redirect: (path) => {
    throw new Error(`redirect:${path}`);
  },
}));
const { default: OrdersPage } = await import("../app/orders/page");
const render = async (page, selectedOrder) =>
  renderToStaticMarkup(
    await OrdersPage({
      searchParams: Promise.resolve({ page, order: selectedOrder }),
    }),
  );

beforeEach(() => {
  authError = null;
  databaseError = false;
  filters = [];
  ranges = [];
  receiptableIds = [];
  rows = [{ ...order }];
});

test("orders are restricted to the current customer and track actual statuses", async () => {
  for (const [status, label] of [
    ["pending", "Pending"],
    ["completed", "Completed"],
    ["not_completed", "Not completed"],
  ]) {
    rows = [{ ...order, status, status_reason: "Unavailable materials" }];
    const markup = await render();
    expect(markup).toContain("Order tracking");
    expect(markup).toContain("TAS-001");
    expect(markup).toContain(label);
    expect(markup).not.toContain("Download receipt");
    expect(markup).not.toContain("View payment details");
    expect(markup.includes("Reason:")).toBe(status === "not_completed");
  }
  expect(
    filters.every(
      (filter) => filter[0] === "user_id" && filter[1] === "customer-1",
    ),
  ).toBe(true);
});

test("only orders with verified payments offer a receipt even before delivery", async () => {
  receiptableIds = [order.id];
  rows = [order, { ...order, id: "order-2", order_number: "TAS-002" }];
  const markup = await render();
  expect(markup).toContain("TAS-002");
  expect((markup.match(/Download receipt/g) ?? []).length).toBe(1);
});

test("email links open the owned order and preserve it through sign-in", async () => {
  const id = "00000000-0000-4000-8000-000000000012";
  authError = new AuthError(401, "Sign in");
  await expect(render(undefined, id)).rejects.toThrow(
    `redirect:/login?next=orders&order=${id}`,
  );
  authError = null;
  rows = [
    { ...order, id },
    { ...order, id: "order-2", order_number: "TAS-002" },
  ];
  expect(await render(undefined, id)).toContain("after payment verification");
  receiptableIds = [id];
  const markup = await render(undefined, id);
  expect(markup).toContain("Download receipt");
  expect(markup).not.toContain("TAS-002");
  expect(filters.slice(-2)).toEqual([
    ["user_id", "customer-1"],
    ["id", id],
  ]);
  rows = [];
  expect(await render(undefined, id)).toContain("Order not found.");
});

test("empty and failed loads have distinct states without leaking database errors", async () => {
  rows = [];
  expect(await render()).toContain("No orders yet.");
  databaseError = true;
  const markup = await render();
  expect(markup).toContain('role="alert"');
  expect(markup).toContain("Try again");
  expect(markup).not.toContain("No orders yet.");
  expect(markup).not.toContain("private database detail");
});

test("guests redirect and unavailable customers cannot query orders", async () => {
  authError = new AuthError(401, "Sign in");
  await expect(render()).rejects.toThrow("redirect:/login");
  authError = new AuthError(403, "Account unavailable");
  expect(await render()).toContain("Account unavailable");
  expect(ranges).toEqual([]);
});

test("pagination fetches one extra row and rejects invalid page values", async () => {
  rows = Array.from({ length: 21 }, (_, index) => ({
    ...order,
    id: `order-${index}`,
  }));
  const markup = await render("2");
  expect(ranges).toEqual([[20, 40]]);
  expect(markup).toContain("/orders?page=1");
  expect(markup).toContain("/orders?page=3");
  expect((markup.match(/<li /g) ?? []).length).toBe(20);
  for (const invalid of ["-1", "1.5", "abc", "100001"]) await render(invalid);
  expect(
    ranges.slice(1).every(([start, end]) => start === 0 && end === 20),
  ).toBe(true);
});

test("unknown statuses do not imply completion", async () => {
  rows = [{ ...order, status: "unknown" }];
  expect(await render()).toContain("Status unavailable");
});
