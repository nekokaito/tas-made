import { beforeEach, expect, mock, test } from "bun:test";

mock.module("server-only", () => ({}));
let rows,
  ranges,
  search,
  databaseError,
  selections,
  customerError,
  referenceProduct,
  productError;
const customer = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Requesting customer",
  email: "customer@example.com",
  phone: "01700000000",
  image_url: "https://res.cloudinary.com/shop/image/upload/profile.webp",
};
const client = {
  from(table) {
    expect(["custom_orders", "users", "products"]).toContain(table);
    let start, end;
    const query = {
      select: (columns) => {
        selections.push({ table, columns });
        return query;
      },
      eq: () => query,
      maybeSingle: async () => ({
        data: table === "products" ? referenceProduct : rows[0],
        error: table === "products" ? productError : null,
      }),
      single: async () => ({
        data: table === "users" ? customer : rows[0],
        error: table === "users" ? customerError : null,
      }),
      order: () => query,
      or: (value) => {
        search = value;
        return query;
      },
      range: (from, to) => {
        start = from;
        end = to;
        ranges.push([from, to]);
        return query;
      },
      then: (resolve, reject) =>
        Promise.resolve({
          data: rows.slice(start, end + 1),
          count: rows.length,
          error:
            databaseError && start > 0
              ? { code: "40001", message: "Local failure" }
              : null,
        }).then(resolve, reject),
    };
    return query;
  },
};
mock.module("../lib/cms/auth", () => ({
  requireAdmin: async () => ({ supabase: client, admin: {} }),
  sameOrigin: () => true,
}));
const { getCms } = await import("../lib/cms/service");
beforeEach(() => {
  rows = Array.from({ length: 501 }, (_, index) => ({
    id: String(index),
    product_code: `TAS-CS${index + 1}`,
    reference_image_url: "private",
    customer,
  }));
  ranges = [];
  search = "";
  databaseError = false;
  selections = [];
  customerError = null;
  referenceProduct = { name: "Crochet bunny", image_url: "/bunny.png" };
  productError = null;
});

test("CMS custom requests return every database batch and allow product ID search", async () => {
  const result = await getCms(
    new Request("http://localhost/api/cms/custom-orders?q=TAS-CS001"),
    ["custom-orders"],
  );
  expect(result.rows.length).toBe(501);
  expect(result.total).toBe(501);
  expect(result.rows.at(-1).id).toBe("500");
  expect(result.rows.every((row) => row.reference_image_url === null)).toBe(
    true,
  );
  expect(ranges).toEqual([
    [0, 499],
    [500, 999],
  ]);
  expect(search).toContain("product_code.ilike.%TAS-CS001%");
  expect(selections[0].columns).toBe(
    "*,customer:users!custom_orders_user_id_fkey(id,name,email,phone,image_url)",
  );
  expect(result.rows[0].customer).toEqual(customer);
});

test("request details include the requesting customer's identity and profile image", async () => {
  const id = "00000000-0000-4000-8000-000000000002";
  rows = [
    {
      id,
      user_id: customer.id,
      reference_product_id: null,
      reference_image_url: "private",
    },
  ];
  const result = await getCms(
    new Request(`http://localhost/api/cms/custom-orders/${id}`),
    ["custom-orders", id],
  );
  expect(result.related.customer).toEqual(customer);
  expect(result.record.reference_image_url).toBeNull();
  expect(selections).toContainEqual({
    table: "users",
    columns: "id,name,email,phone,image_url",
  });
  customerError = { code: "40001", message: "Customer lookup failed" };
  await expect(
    getCms(new Request("http://localhost"), ["custom-orders", id]),
  ).rejects.toMatchObject({ status: 409 });
});

test("a failed later batch fails the complete list instead of hiding older requests", async () => {
  databaseError = true;
  await expect(
    getCms(new Request("http://localhost/api/cms/custom-orders"), [
      "custom-orders",
    ]),
  ).rejects.toMatchObject({ status: 409 });
});

test("custom request details include the linked product picture and propagate lookup failures", async () => {
  const id = "00000000-0000-4000-8000-000000000002";
  rows = [
    {
      id,
      user_id: customer.id,
      reference_product_id: "00000000-0000-4000-8000-000000000003",
    },
  ];
  const result = await getCms(new Request("http://localhost"), [
    "custom-orders",
    id,
  ]);
  expect(result.related.product).toEqual(referenceProduct);
  expect(selections).toContainEqual({
    table: "products",
    columns: "name,image_url",
  });
  referenceProduct = null;
  expect(
    (await getCms(new Request("http://localhost"), ["custom-orders", id]))
      .related.product,
  ).toBeNull();
  productError = { code: "40001", message: "Product lookup failed" };
  await expect(
    getCms(new Request("http://localhost"), ["custom-orders", id]),
  ).rejects.toMatchObject({ status: 409 });
});
