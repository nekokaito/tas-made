// Run after a build configured with the local URL/key below. No remote services.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, dirname, basename } from "node:path";

const origin = "http://127.0.0.1:3011";
const supabaseUrl = "http://127.0.0.1:54329";
const adminId = "00000000-0000-4000-8000-000000000001";
const customerId = "00000000-0000-4000-8000-000000000002";
const identities = new Map();
function user(id) {
  return {
    id,
    aud: "authenticated",
    role: "authenticated",
    email: `${id === adminId ? "admin" : "customer"}@example.invalid`,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    created_at: new Date().toISOString(),
  };
}
function token(id) {
  const parts = [
    Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
      "base64url",
    ),
    Buffer.from(
      JSON.stringify({
        sub: id,
        aud: "authenticated",
        role: "authenticated",
        iss: `${supabaseUrl}/auth/v1`,
        iat: Math.floor(Date.now() / 1000),
        amr: [{ method: "password", timestamp: Math.floor(Date.now() / 1000) }],
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    ).toString("base64url"),
  ];
  const result = `${parts.join(".")}.${createHmac("sha256", "local-fixture-only").update(parts.join(".")).digest("base64url")}`;
  identities.set(result, id);
  return result;
}
const stub = createServer(async (req, res) => {
  const url = new URL(req.url, supabaseUrl);
  const id = identities.get(req.headers.authorization?.replace("Bearer ", ""));
  const json = (data, status = 200) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };
  if (url.pathname === "/auth/v1/token") {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const input = JSON.parse(raw);
    if (
      input.password !== "local-integration-test" ||
      !["admin@example.invalid", "customer@example.invalid"].includes(
        input.email,
      )
    )
      return json(
        { msg: "Invalid credentials", code: "invalid_credentials" },
        400,
      );
    const account = input.email.startsWith("admin") ? adminId : customerId;
    return json({
      access_token: token(account),
      refresh_token: "local-refresh",
      token_type: "bearer",
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: user(account),
    });
  }
  if (url.pathname === "/auth/v1/user")
    return id ? json(user(id)) : json({ msg: "Unauthorized" }, 401);
  if (url.pathname === "/auth/v1/logout") {
    res.writeHead(204);
    return res.end();
  }
  if (url.pathname === "/auth/v1/.well-known/jwks.json")
    return json({ keys: [] });
  if (url.pathname === "/rest/v1/admins") {
    if (!id) return json({ code: "42501" }, 403);
    return json(
      id === adminId
        ? [
            {
              id: adminId,
              name: "Local test admin",
              email: "admin@example.invalid",
              phone: null,
              image_url: null,
              image_public_id: null,
              created_at: new Date().toISOString(),
            },
          ]
        : [],
    );
  }
  if (url.pathname === "/rest/v1/users") {
    return json(
      id === customerId
        ? [
            {
              id: customerId,
              name: "Local test customer",
              email: "customer@example.invalid",
              phone: "01700000000",
              image_url: null,
              created_at: new Date().toISOString(),
            },
          ]
        : [],
    );
  }
  if (url.pathname === "/rest/v1/rpc/cms_dashboard" && id === adminId)
    return json({
      customers: 0,
      active_products: 0,
      pending_orders: 0,
      completed_orders: 0,
      not_completed_orders: 0,
      pending_requests: 0,
      pending_payments: 0,
      paid_unsuccessful_orders: 0,
      page_views: 0,
      sessions: 0,
      verified_gross_receipts: 0,
    });
  if (url.pathname === "/rest/v1/products" && id === adminId) {
    res.setHeader("Content-Range", "*/0");
    return json([]);
  }
  if (url.pathname === "/rest/v1/notifications" && id === customerId) {
    if (
      url.searchParams.get("user_id") !== `eq.${customerId}` ||
      !url.searchParams
        .get("select")
        ?.includes(
          "customRequest:custom_orders!notifications_custom_order_id_fkey(title,product_code,is_product_request,referenceProduct:products!custom_orders_reference_product_id_fkey(product_code))",
        )
    )
      return json({ code: "PGRST200" }, 400);
    res.setHeader("Content-Range", "0-1/2");
    return json([
      {
        id: "test-notice",
        title: "Custom request rejected",
        message: "We cannot make this design.",
        is_read: false,
        created_at: "2026-12-02T09:00:00Z",
        customRequest: {
          title: "Crochet cat",
          product_code: "TAS-CS002",
          is_product_request: false,
          referenceProduct: null,
        },
      },
      {
        id: "quote-notice",
        title: "Your custom quote is ready",
        message: "Review the proposed price.",
        is_read: false,
        created_at: "2026-12-02T08:00:00Z",
        customRequest: {
          title: "Crochet bunny",
          product_code: "TAS-CS005",
          is_product_request: true,
          referenceProduct: { product_code: "TAS-PR004" },
        },
      },
    ]);
  }
  if (url.pathname === "/rest/v1/custom_orders" && id === customerId) {
    if (url.searchParams.get("user_id") !== `eq.${customerId}`)
      return json({ code: "42501" }, 403);
    const requestedCode = url.searchParams.get("product_code");
    const rejectedRequest = {
      id: "00000000-0000-4000-8000-000000000003",
      product_code: "TAS-CS002",
      title: "Crochet cat",
      description: "A blue crochet cat",
      status: "rejected",
      admin_note: "We cannot make this design.",
      created_at: "2026-12-02T09:00:00Z",
      reference_image_public_id: null,
    };
    if (requestedCode === `eq.${rejectedRequest.product_code}`)
      return json([rejectedRequest]);
    return json(requestedCode ? [] : [rejectedRequest]);
  }
  return json({ code: "PGRST205" }, 404);
});

const directory = await mkdtemp(join(tmpdir(), "tasmade-cms-http-"));
await new Promise((resolve) => stub.listen(54329, "127.0.0.1", resolve));
let output = "";
const child = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3011"],
  {
    cwd: process.cwd(),
    windowsHide: true,
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_local_test_only",
      CMS_DATA_DIR: directory,
      CLOUDINARY_URL: "",
      CLOUDINARY_API_KEY: "",
      CLOUDINARY_API_SECRET: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
child.stdout.on("data", (chunk) => {
  output += chunk;
});
child.stderr.on("data", (chunk) => {
  output += chunk;
});
let cookie = "";
async function request(path, method = "GET", body, extra = {}) {
  const response = await fetch(origin + path, {
    method,
    redirect: "manual",
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      Cookie: cookie,
      ...extra,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const updatedCookies = new Map(
    cookie
      .split("; ")
      .filter(Boolean)
      .map((value) => {
        const index = value.indexOf("=");
        return [value.slice(0, index), value.slice(index + 1)];
      }),
  );
  for (const value of response.headers.getSetCookie()) {
    const entry = value.split(";")[0];
    const index = entry.indexOf("=");
    const name = entry.slice(0, index),
      contents = entry.slice(index + 1);
    if (!contents || /max-age=0(?:;|$)/i.test(value))
      updatedCookies.delete(name);
    else updatedCookies.set(name, contents);
  }
  cookie = [...updatedCookies]
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
  return response;
}
try {
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (child.exitCode !== null)
      throw new Error("Local Next.js server exited before starting.");
    try {
      await fetch(origin + "/cms/login");
      ready = true;
      break;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  assert.ok(ready, "Local server must start");
  const login = await request("/cms/login");
  assert.equal(login.status, 200);
  const html = await login.text();
  assert.match(html, /type="email"/);
  assert.doesNotMatch(html, /CMS_PASSWORD/);
  for (const section of [
    "dashboard",
    "products",
    "categories",
    "users",
    "orders",
    "payments",
    "custom-orders",
    "payment-methods",
    "analytics",
    "notifications",
    "profile",
  ]) {
    const result = await request(`/cms/${section}`);
    if (result.status === 307)
      assert.equal(result.headers.get("location"), "/cms/login");
    else {
      assert.equal(result.status, 200);
      assert.match(
        await result.text(),
        /url=\/cms\/login/,
        `Streamed guest redirect: ${section}`,
      );
    }
  }
  for (const path of [
    "products",
    "products/not-a-uuid",
    "categories",
    "users",
    "orders",
    "payments",
    "custom-orders",
    "dashboard",
    "profile",
    "reference/00000000-0000-4000-8000-000000000001",
  ]) {
    const result = await request(`/api/cms/${path}`);
    assert.equal(result.status, 401, `Guest API protection: ${path}`);
  }
  assert.equal(
    (
      await request(
        "/api/cms/categories",
        "POST",
        { name: "Bad", slug: "bad" },
        { Origin: "https://example.invalid" },
      )
    ).status,
    403,
  );
  const wrongLogin = await request("/api/cms/session", "POST", {
    email: "admin@example.invalid",
    password: "wrong",
  });
  assert.equal(wrongLogin.status, 401, await wrongLogin.text());
  assert.equal(
    (
      await request("/api/cms/session", "POST", {
        email: "admin@example.invalid",
        password: "local-integration-test",
        admin: true,
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request("/api/cms/session", "POST", {
        email: "customer@example.invalid",
        password: "local-integration-test",
      })
    ).status,
    403,
  );
  let result = await request("/api/auth/session", "POST", {
    email: "customer@example.invalid",
    password: "local-integration-test",
  });
  assert.equal(result.status, 200);
  const customerCookie = cookie;
  assert.equal((await request("/api/auth/session")).status, 200);
  const customerProfile = await request("/profile");
  assert.equal(customerProfile.status, 200);
  const profileMarkup = await customerProfile.text();
  assert.match(profileMarkup, /<section[^>]*aria-label="Your profile"/);
  assert.match(profileMarkup, /Your account/);
  assert.match(profileMarkup, /Save photo/);
  assert.match(profileMarkup, /Sign out/);
  for (const view of ["unread", "history"]) {
    const notices = await request(`/api/auth/notifications?view=${view}`);
    assert.equal(notices.status, 200);
    const page = await notices.json();
    assert.equal(page.customerId, customerId);
    assert.deepEqual(page.items[0].customRequest, {
      title: "Crochet cat",
      product_code: "TAS-CS002",
      is_product_request: false,
      referenceProduct: null,
    });
    assert.deepEqual(page.items[1].customRequest, {
      title: "Crochet bunny",
      product_code: "TAS-CS005",
      is_product_request: true,
      referenceProduct: { product_code: "TAS-PR004" },
    });
  }
  const linkedRequest = await request("/api/custom-orders?request=TAS-CS002");
  assert.equal(linkedRequest.status, 200);
  const linkedData = await linkedRequest.json();
  assert.equal(linkedData.customerId, customerId);
  assert.equal(linkedData.orders.length, 1);
  assert.equal(linkedData.orders[0].status, "rejected");
  assert.equal(linkedData.orders[0].product_code, "TAS-CS002");
  const unavailable = await request("/api/custom-orders?request=TAS-CS003");
  assert.equal(unavailable.status, 200);
  assert.deepEqual((await unavailable.json()).orders, []);
  assert.equal((await request("/api/cms/session")).status, 401);
  result = await request("/api/cms/session", "POST", {
    email: "admin@example.invalid",
    password: "local-integration-test",
  });
  assert.equal(result.status, 200);
  assert.ok(cookie);
  assert.ok(
    cookie.includes(customerCookie),
    "Admin login preserves customer cookies",
  );
  assert.equal((await request("/api/auth/session")).status, 200);
  assert.equal((await request("/api/cms/session")).status, 200);
  for (const section of [
    "dashboard",
    "products",
    "categories",
    "users",
    "orders",
    "payments",
    "custom-orders",
    "payment-methods",
    "analytics",
    "notifications",
    "profile",
  ]) {
    const page = await request(`/cms/${section}`);
    assert.equal(page.status, 200, `Admin page renders: ${section}`);
    assert.match(await page.text(), /Local test admin/);
  }
  result = await request("/api/cms/products");
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("cache-control"), "private, no-store");
  assert.deepEqual((await result.json()).rows, []);
  assert.equal((await request("/api/cms/dashboard")).status, 200);
  assert.equal(
    (
      await request("/api/cms/categories", "POST", {
        name: "",
        slug: "invalid slug",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request("/api/cms/orders/not-a-uuid", "PATCH", {
        status: "completed",
      })
    ).status,
    400,
  );
  result = await request("/api/cms/session", "DELETE");
  assert.equal(result.status, 200);
  assert.equal((await request("/api/cms/products")).status, 401);
  assert.equal(
    (await request("/api/auth/session")).status,
    200,
    "CMS logout preserves customer login",
  );
  assert.equal(
    (
      await request("/api/cms/session", "POST", {
        email: "admin@example.invalid",
        password: "local-integration-test",
      })
    ).status,
    200,
  );
  assert.equal((await request("/api/auth/session", "DELETE")).status, 200);
  assert.equal((await request("/api/auth/session")).status, 401);
  assert.equal(
    (await request("/api/cms/session")).status,
    200,
    "Customer logout preserves CMS login",
  );
  console.log(
    "CMS HTTP integration passed: guest/customer denial, CSRF, login/logout, 11 admin pages, no-store responses, validation. Local stub only.",
  );
} catch (error) {
  console.error(output);
  throw error;
} finally {
  if (child.exitCode === null && child.signalCode === null) {
    const stopped = once(child, "exit");
    child.kill();
    await stopped;
  }
  await new Promise((resolve) => stub.close(resolve));
  assert.equal(dirname(resolve(directory)), resolve(tmpdir()));
  assert.ok(basename(directory).startsWith("tasmade-cms-http-"));
  await rm(directory, { recursive: true, force: true });
}
