// Start an isolated server first. Never run mutation tests against the real catalog.
// CMS_PASSWORD=cms-integration-test-password CMS_DATA_DIR=<temporary-directory> npx next dev -p 3011 --webpack
import assert from "node:assert/strict";

const origin = "http://localhost:3011";
let cookie = "";
async function request(path, method = "GET", body, extra = {}) {
  const response = await fetch(origin + path, {
    method,
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      Cookie: cookie,
      ...extra,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { response, body: await response.json() };
}
let result = await request("/api/cms/session");
assert.equal(result.body.configured, true);
assert.equal(result.body.authenticated, false);
let catalog = (await request("/api/catalog")).body;
const original = catalog.products.find((product) => product.id === 1);
assert.ok(original, "Use an isolated catalog seeded from test/product.ts");
result = await request("/api/cms/products/1", "DELETE", undefined, {
  "If-Match": catalog.revision,
});
assert.equal(result.response.status, 401, "Unauthenticated mutation must fail");
result = await request("/api/cms/session", "POST", {
  password: "wrong-password",
});
assert.equal(result.response.status, 401);
result = await request("/api/cms/session", "POST", {
  password: "cms-integration-test-password",
});
assert.equal(
  result.response.status,
  200,
  "Use the documented isolated test password",
);
cookie = result.response.headers.get("set-cookie").split(";")[0];
assert.match(result.response.headers.get("set-cookie"), /httponly/i);
assert.equal((await request("/api/cms/session")).body.authenticated, true);
result = await request("/api/cms/products/1", "DELETE", undefined, {
  "If-Match": catalog.revision,
  Origin: "https://example.com",
});
assert.equal(result.response.status, 403, "Cross-origin mutation must fail");
result = await request(
  "/api/cms/products/1",
  "PUT",
  { ...original, price: -1 },
  { "If-Match": catalog.revision },
);
assert.equal(result.response.status, 400);
const updated = {
  ...original,
  name: "CMS verification item",
  price: 123.45,
  tags: ["Verified"],
  isBestSeller: true,
};
result = await request("/api/cms/products/1", "PUT", updated, {
  "If-Match": catalog.revision,
});
assert.equal(result.response.status, 200);
assert.equal(
  result.body.products.find((product) => product.id === 1).name,
  updated.name,
);
result = await request("/api/cms/products/1", "PUT", original, {
  "If-Match": catalog.revision,
});
assert.equal(
  result.response.status,
  409,
  "Stale revision must not overwrite saved data",
);
catalog = (await request("/api/catalog")).body;
assert.equal(
  catalog.products.find((product) => product.id === 1).price,
  updated.price,
);
for (const path of [
  "/cms",
  "/products",
  "/product/1",
  "/wishlist",
  "/custom-order",
  "/",
]) {
  const response = await fetch(origin + path, { headers: { Cookie: cookie } });
  assert.equal(response.status, 200, `${path} must render`);
  const html = await response.text();
  assert.ok(
    html.includes(updated.name),
    `${path} must receive updated catalog`,
  );
}
result = await request("/api/cms/products/1", "DELETE", undefined, {
  "If-Match": catalog.revision,
});
assert.equal(result.response.status, 200);
catalog = (await request("/api/catalog")).body;
assert.equal(
  catalog.products.some((product) => product.id === 1),
  false,
  "Deletion must persist across reads",
);
for (const product of catalog.products) {
  result = await request(
    `/api/cms/products/${product.id}`,
    "DELETE",
    undefined,
    { "If-Match": catalog.revision },
  );
  assert.equal(result.response.status, 200);
  catalog = result.body;
}
assert.deepEqual(
  (await request("/api/catalog")).body.products,
  [],
  "An empty catalog must not reseed deleted products",
);
result = await request("/api/cms/session", "DELETE");
assert.equal(result.response.status, 200);
cookie = "";
assert.equal((await request("/api/cms/session")).body.authenticated, false);
console.log(
  "CMS integration passed: login, authorization, CSRF, validation, update, conflict protection, SSR routes, delete, empty catalog, logout.",
);
