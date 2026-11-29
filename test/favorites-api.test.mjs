import { beforeEach, expect, mock, test } from "bun:test";

mock.module("server-only", () => ({}));
const customerId = "00000000-0000-4000-8000-000000000001";
const productId = "00000000-0000-4000-8000-000000000002";
let authenticated,
  profileVisible,
  available,
  databaseError,
  productError,
  rows,
  writes,
  filters,
  pages;
const client = {
  auth: {
    getClaims: async () => ({
      data: {
        claims: {
          sub: customerId,
          amr: [{ timestamp: Math.floor(Date.now() / 1000) }],
        },
      },
      error: null,
    }),
    getUser: async () => ({
      data: { user: authenticated ? { id: customerId } : null },
      error: null,
    }),
  },
  from(table) {
    if (table === "users")
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: profileVisible ? { id: customerId } : null,
              error: null,
            }),
          }),
        }),
      };
    if (table === "products") {
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => ({
          data: available ? { id: productId } : null,
          error: productError,
        }),
      };
      return query;
    }
    expect(table).toBe("favorites");
    const query = {
      select: () => query,
      eq: (column, value) => {
        filters.push([column, value]);
        return query;
      },
      order: () => query,
      range: async (start, end) => {
        pages++;
        return { data: rows.slice(start, end + 1), error: databaseError };
      },
      upsert: async (input, options) => {
        writes.push({ input, options });
        return { error: databaseError };
      },
      delete: () => {
        writes.push({ delete: true });
        return query;
      },
      then: (resolve, reject) =>
        Promise.resolve({ error: databaseError }).then(resolve, reject),
    };
    return query;
  },
};
mock.module("../lib/supabase/server", () => ({
  createClient: async () => client,
}));
const { GET, PUT, DELETE } = await import("../app/api/auth/favorites/route");
const request = (method, input = { productId }, origin = "http://localhost") =>
  new Request("http://localhost/api/auth/favorites", {
    method,
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
beforeEach(() => {
  authenticated = true;
  profileVisible = true;
  available = true;
  databaseError = null;
  productError = null;
  rows = [{ product_id: productId }];
  writes = [];
  filters = [];
  pages = 0;
});

test("favorites require an active customer, including existing blocked sessions and admins", async () => {
  for (const guest of [true, false]) {
    authenticated = !guest;
    profileVisible = false;
    expect((await GET()).status).toBe(guest ? 401 : 403);
    expect((await PUT(request("PUT"))).status).toBe(guest ? 401 : 403);
    expect((await DELETE(request("DELETE"))).status).toBe(guest ? 401 : 403);
  }
  expect(writes).toHaveLength(0);
});

test("listing returns only the authenticated customer's IDs and reads subsequent pages", async () => {
  rows = Array.from({ length: 501 }, (_, index) => ({
    product_id: String(index),
  }));
  const response = await GET();
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  const data = await response.json();
  expect(data.customerId).toBe(customerId);
  expect(data.favoriteIds).toHaveLength(501);
  expect(pages).toBe(2);
  expect(filters).toEqual([
    ["user_id", customerId],
    ["user_id", customerId],
  ]);
});

test("saving is idempotent and removal is scoped to both customer and product", async () => {
  expect((await PUT(request("PUT"))).status).toBe(200);
  expect(writes[0]).toEqual({
    input: { user_id: customerId, product_id: productId },
    options: { onConflict: "user_id,product_id", ignoreDuplicates: true },
  });
  const response = await DELETE(request("DELETE"));
  expect(await response.json()).toEqual({
    customerId,
    productId,
    saved: false,
  });
  expect(filters).toEqual([
    ["user_id", customerId],
    ["product_id", productId],
  ]);
});

test("invalid input, identity injection and cross-origin mutations never write", async () => {
  for (const input of [
    { productId: "demo-1" },
    { productId, user_id: customerId },
    {},
  ]) {
    expect((await PUT(request("PUT", input))).status).toBe(400);
    expect((await DELETE(request("DELETE", input))).status).toBe(400);
  }
  expect(
    (await PUT(request("PUT", { productId }, "https://other.invalid"))).status,
  ).toBe(403);
  expect(
    (await DELETE(request("DELETE", { productId }, "https://other.invalid")))
      .status,
  ).toBe(403);
  expect(writes).toHaveLength(0);
});

test("unavailable products and database failures remain explicit errors", async () => {
  available = false;
  expect((await PUT(request("PUT"))).status).toBe(404);
  expect(writes).toHaveLength(0);
  productError = { code: "offline" };
  expect((await PUT(request("PUT"))).status).toBe(503);
  available = true;
  productError = null;
  databaseError = { code: "offline" };
  expect((await GET()).status).toBe(503);
  expect((await PUT(request("PUT"))).status).toBe(503);
  expect((await DELETE(request("DELETE"))).status).toBe(503);
});
