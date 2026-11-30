import { beforeEach, expect, mock, test } from "bun:test";

mock.module("server-only", () => ({}));
let rows, ranges, search, databaseError;
const client = {
  from(table) {
    expect(table).toBe("custom_orders");
    let start, end;
    const query = {
      select: () => query,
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
  }));
  ranges = [];
  search = "";
  databaseError = false;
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
});

test("a failed later batch fails the complete list instead of hiding older requests", async () => {
  databaseError = true;
  await expect(
    getCms(new Request("http://localhost/api/cms/custom-orders"), [
      "custom-orders",
    ]),
  ).rejects.toMatchObject({ status: 409 });
});
