import { beforeEach, expect, mock, test } from "bun:test";

const expireTag = mock();
mock.module("next/cache", () => ({
  unstable_cache: (read) => read,
  revalidateTag: expireTag,
}));
mock.module("server-only", () => ({}));
const id = "00000000-0000-4000-8000-000000000001";
let identity, writes, result, calls;
const query = {
  select: (columns) => {
    calls.push(["select", columns]);
    return query;
  },
  eq: (...args) => {
    calls.push(["eq", ...args]);
    return query;
  },
  order: (...args) => {
    calls.push(["order", ...args]);
    return query;
  },
  range: async () => result,
  insert: (input) => {
    writes.push(["insert", input]);
    return query;
  },
  update: (input) => {
    writes.push(["update", input]);
    return query;
  },
  delete: () => {
    writes.push(["delete"]);
    return query;
  },
  maybeSingle: async () => result,
};
mock.module("../lib/supabase/server", () => ({
  createClient: async (scope) => {
    expect(scope).toBe("cms");
    return {
      auth: {
        getUser: async () => ({
          data: { user: identity ? { id } : null },
          error: null,
        }),
        getClaims: async () => ({
          data: {
            claims: {
              sub: id,
              amr: [{ timestamp: Math.floor(Date.now() / 1000) }],
            },
          },
          error: null,
        }),
      },
      from: (table) =>
        table === "admins"
          ? {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: identity === "admin" ? { id } : null,
                    error: null,
                  }),
                }),
              }),
            }
          : query,
    };
  },
}));
mock.module("../lib/supabase/public", () => ({
  createPublicClient: () => ({ from: () => query }),
}));

const { GET, POST, PATCH, DELETE } =
  await import("../app/api/cms/[...path]/route");
const { readPublishedReels } = await import("../lib/reels-data");
const origin = "http://localhost";
const input = {
  instagram_url: "https://instagram.com/tas.made/reel/Cat?igsh=123",
  product_id: null,
  is_published: true,
};
function send(handler, method, { item, body, source = origin } = {}) {
  const path = item ? ["reels", item] : ["reels"];
  const request = new Request(`${origin}/api/cms/${path.join("/")}`, {
    method,
    headers: { origin: source },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return handler(request, { params: Promise.resolve({ path }) });
}

beforeEach(() => {
  expireTag.mockClear();
  identity = "admin";
  calls = [];
  writes = [];
  result = { data: { id }, error: null };
});

test("CMS requires an admin session and same-origin writes", async () => {
  await expect(
    send(POST, "POST", { body: input, source: "https://other.test" }),
  ).resolves.toHaveProperty("status", 403);
  identity = null;
  expect((await send(GET, "GET")).status).toBe(401);
  expect((await send(DELETE, "DELETE", { item: id })).status).toBe(401);
  identity = "customer";
  expect((await send(GET, "GET")).status).toBe(403);
  expect((await send(POST, "POST", { body: input })).status).toBe(403);
  expect(writes).toEqual([]);
  expect(expireTag).not.toHaveBeenCalled();
});

test("CMS validates and canonicalizes writes and handles duplicates and missing reels", async () => {
  expect(
    (
      await send(POST, "POST", {
        body: { ...input, instagram_url: "https://other.test/reel/Cat/" },
      })
    ).status,
  ).toBe(400);
  expect(writes).toEqual([]);
  expect((await send(POST, "POST", { body: input })).status).toBe(200);
  expect(expireTag).toHaveBeenCalledWith("published-reels", { expire: 0 });
  expect(writes[0]).toEqual([
    "insert",
    { ...input, instagram_url: "https://www.instagram.com/reel/Cat/" },
  ]);
  expect(
    (
      await send(PATCH, "PATCH", {
        item: id,
        body: { ...input, is_published: false, display_order: 3 },
      })
    ).status,
  ).toBe(200);
  expect(writes[1][1].is_published).toBe(false);
  expect(writes[1][1]).not.toHaveProperty("display_order");
  result = { data: null, error: { code: "23505", message: "duplicate" } };
  const duplicate = await send(POST, "POST", { body: input });
  expect(duplicate.status).toBe(409);
  expect(await duplicate.json()).toEqual({
    error: "This Instagram Reel is already saved.",
  });
  result = { data: null, error: null };
  expect((await send(DELETE, "DELETE", { item: id })).status).toBe(404);
});

test("the storefront fetches only URLs and IDs for published reels, newest first", async () => {
  const url = "https://www.instagram.com/reel/Cat/";
  result = {
    data: [{ id, instagram_url: url }],
    error: null,
  };
  expect(await readPublishedReels()).toEqual([{ id, instagram_url: url }]);
  expect(calls).toEqual([
    ["select", "id,instagram_url"],
    ["eq", "is_published", true],
    ["order", "created_at", { ascending: false }],
    ["order", "id"],
  ]);
});

test("the CMS lists reels newest first", async () => {
  result = { data: [], error: null };
  expect((await send(GET, "GET")).status).toBe(200);
  expect(calls.filter(([method]) => method === "order")).toEqual([
    ["order", "created_at", { ascending: false }],
    ["order", "id"],
    ["order", "name"],
    ["order", "id"],
  ]);
});
