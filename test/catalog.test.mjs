import { afterAll, beforeEach, expect, mock, test } from "bun:test";

// Exercise the real Supabase SDK against a local Data API stub; no remote keys.
const category = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Crochet",
  slug: "crochet",
};
const product = {
  product_code: "TAS-PR001",
  id: "00000000-0000-4000-8000-000000000002",
  name: "Crochet cat",
  slug: "crochet-cat",
  price: "450.50",
  image_url: "https://res.cloudinary.com/demo/image/upload/cat.webp",
  description: "Handmade cat",
  tags: ["Gift"],
  bestseller: true,
  stock: 3,
  category_id: category.id,
  categories: category,
};
let rows = [product];
let fail = false;
let requests = [];
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch(request) {
    requests.push({ url: request.url, headers: new Headers(request.headers) });
    if (fail)
      return Response.json(
        { message: "Database unavailable", code: "XX000" },
        { status: 500 },
      );
    const url = new URL(request.url);
    const offset = Number(url.searchParams.get("offset") ?? 0);
    const limit = Number(url.searchParams.get("limit") ?? 500);
    return Response.json(rows.slice(offset, offset + limit));
  },
});
mock.module("next/cache", () => ({ unstable_cache: (read) => read }));
mock.module("server-only", () => ({}));
mock.module("../lib/supabase/config", () => ({
  getSupabaseConfig: () => ({
    url: server.url.origin,
    publishableKey: "sb_publishable_local_test_only",
  }),
}));
const { readCatalog } = await import("../lib/cms/catalog");
const { GET } = await import("../app/api/catalog/route");
beforeEach(() => {
  rows = [product];
  fail = false;
  requests = [];
});
afterAll(() => server.stop(true));

test("public catalog uses active CMS products, UUIDs, categories and Cloudinary images", async () => {
  const response = await GET();
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  const catalog = await response.json();
  expect(catalog.products).toEqual([
    {
      id: product.id,
      productCode: product.product_code,
      name: product.name,
      slug: product.slug,
      price: 450.5,
      image: product.image_url,
      description: product.description,
      tags: product.tags,
      isBestSeller: true,
      stock: 3,
      categoryId: category.id,
      category,
    },
  ]);
  const request = requests[0];
  const url = new URL(request.url);
  expect(url.pathname).toBe("/rest/v1/products");
  expect(url.searchParams.get("is_active")).toBe("eq.true");
  expect(url.searchParams.get("order")).toBe("created_at.desc,id.asc");
  expect(url.searchParams.get("select")).not.toContain("created_by");
  expect(url.searchParams.get("select")).not.toContain("image_public_id");
  expect(request.headers.get("apikey")).toBe("sb_publishable_local_test_only");
  expect(request.headers.get("authorization")).toBe(
    "Bearer sb_publishable_local_test_only",
  );
  expect(request.headers.get("cookie")).toBeNull();
});

test("empty CMS stays empty without demo fallback", async () => {
  rows = [];
  expect((await readCatalog()).products).toEqual([]);
});

test("active products remain in the storefront catalog at zero stock", async () => {
  rows = [{ ...product, stock: 0 }];
  expect((await readCatalog()).products).toMatchObject([
    { id: product.id, stock: 0 },
  ]);
  expect(new URL(requests[0].url).searchParams.get("stock")).toBeNull();
});

test("catalog retrieves subsequent pages and reflects CMS updates", async () => {
  rows = Array.from({ length: 501 }, (_, index) => ({
    ...product,
    id: String(index),
  }));
  const first = await readCatalog();
  expect(first.products).toHaveLength(501);
  expect(requests).toHaveLength(2);
  rows = [{ ...product, name: "Updated CMS product" }];
  const updated = await readCatalog();
  expect(updated.products[0].name).toBe("Updated CMS product");
  expect(updated.revision).not.toBe(first.revision);
});

test("database errors produce a failed HTTP response without demo data", async () => {
  fail = true;
  const response = await GET();
  expect(response.status).toBe(500);
  expect(await response.json()).toEqual({
    error: "Unable to load the catalog.",
  });
});
