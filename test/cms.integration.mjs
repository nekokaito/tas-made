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
const paymentId = "00000000-0000-4000-8000-000000000003";
const orderId = "00000000-0000-4000-8000-000000000004";
const cmsNoticeId = "00000000-0000-4000-8000-000000000009";
const complaintId = "00000000-0000-4000-8000-000000000010";
const guestComplaint = {
  id: "00000000-0000-4000-8000-000000000011",
  message: "The item arrived without a gift note.",
};
const adminNotices = [
  {
    id: cmsNoticeId,
    admin_id: adminId,
    kind: "order",
    record_id: orderId,
    title: "New order",
    message: "Order Recipient placed order TAS-LOCAL-ORDER.",
    is_read: false,
    created_at: "2026-12-05T09:00:00+00:00",
  },
];
let orderStatus = "pending";
let deliveryRates = { inside: 80, outside: 130, version: 1 };
const notificationEmailSettings = {
  email: null,
  lastSentAt: null,
  pending: 0,
  failed: 0,
  lastError: null,
};
let orderPaymentVerified = false;
let receiptItemCount = 2;
let receiptPaymentHistory = true;
let customerReceiptInstalled = true;
const identities = new Map();
function receiptFixture() {
  return {
    record: {
      id: orderId,
      order_number: "TAS-LOCAL-ORDER",
      user_id: customerId,
      customer_name: "Order Recipient",
      customer_phone: "01900000000",
      customer_email: "order@example.invalid",
      delivery_address: "12 Example Road\nধানমন্ডি, ঢাকা",
      subtotal: 550 + (receiptItemCount - 2) * 10,
      delivery_charge: 130,
      total_amount: 680 + (receiptItemCount - 2) * 10,
      created_at: "2026-12-03T12:00:00Z",
      updated_at: "2026-12-03T12:05:00Z",
      status: orderStatus,
    },
    related: {
      items: Array.from({ length: receiptItemCount }, (_, index) => ({
        item_name:
          index === 0
            ? "Crochet Bear"
            : index === 1
              ? "Custom Flower Bouquet"
              : `Crochet accessory ${index + 1}`,
        quantity: index === 0 ? 2 : 1,
        unit_price: index === 0 ? 125 : index === 1 ? 300 : 10,
        custom_order_id:
          index === 1 ? "00000000-0000-4000-8000-000000000008" : null,
      })),
      payments: receiptPaymentHistory
        ? [
            {
              id: paymentId,
              provider: "bkash",
              amount: 680,
              status: orderPaymentVerified ? "verified" : "pending",
              receiver_number: "01700000000",
              sender_number: "01800000000",
              transaction_id: "TASBKASH01",
              created_at: "2026-12-03T12:01:00Z",
              verified_at: orderPaymentVerified ? "2026-12-03T12:05:00Z" : null,
            },
          ]
        : [],
    },
  };
}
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
    if (id === adminId)
      return json([{ id: customerId, image_url: "/pookie.png" }]);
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
  if (url.pathname === "/rest/v1/delivery_rates" && id)
    return json(deliveryRates);
  if (url.pathname === "/rest/v1/rpc/cms_notification_email_settings" && id === adminId)
    return json(notificationEmailSettings);
  if (url.pathname === "/rest/v1/rpc/cms_save_notification_email" && id === adminId) {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    notificationEmailSettings.email = JSON.parse(raw).p_email;
    return json(notificationEmailSettings);
  }
  if (url.pathname === "/rest/v1/rpc/cms_save_delivery_rates" && id === adminId) {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const { p_inside, p_outside, p_expected_version } = JSON.parse(raw);
    if (p_expected_version !== deliveryRates.version)
      return json({ code: "40001", message: "Delivery charges changed." }, 409);
    deliveryRates = {
      inside: p_inside,
      outside: p_outside,
      version: deliveryRates.version + 1,
    };
    return json(deliveryRates);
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
  if (url.pathname === "/rest/v1/payments" && id === adminId) {
    const payment = receiptFixture().related.payments[0];
    if (url.searchParams.get("id") === `eq.${payment?.id}`)
      return json([{ ...payment, order_id: orderId }]);
    if (url.searchParams.get("order_id") === `eq.${orderId}`)
      return json(receiptFixture().related.payments);
    assert.match(
      url.searchParams.get("select"),
      /order:orders!payments_order_id_fkey\(order_number,customer:users!orders_user_id_fkey\(name,image_url\)\)/,
    );
    res.setHeader("Content-Range", "0-0/1");
    return json([
      {
        id: paymentId,
        order_id: "00000000-0000-4000-8000-000000000004",
        provider: "bkash",
        amount: 680,
        status: "pending",
        receiver_number: "01700000000",
        sender_number: "01800000000",
        transaction_id: "TASBKASH01",
        order: {
          order_number: "TAS-LOCAL-ORDER",
          customer: {
            name: "Paying Customer",
            image_url: "/pookie.png",
          },
        },
      },
    ]);
  }
  if (
    url.pathname === "/rest/v1/orders" &&
    id === customerId &&
    url.searchParams.get("user_id") === `eq.${customerId}`
  )
    return json([receiptFixture().record]);
  if (
    ["/rest/v1/orders", "/rest/v1/rpc/cms_filter_orders"].includes(
      url.pathname,
    ) &&
    id === adminId
  ) {
    if (
      url.searchParams.get("order_number") !== "eq.TAS-LOCAL-ORDER" &&
      url.searchParams.get("id") !== `eq.${orderId}` &&
      url.searchParams.get("id") !== `in.(${orderId})`
    )
      return json(
        { code: "PGRST100", message: "Expected exact order search" },
        400,
      );
    res.setHeader("Content-Range", "0-0/1");
    const { record, related } = receiptFixture();
    if (req.headers.accept === "application/vnd.pgrst.object+json")
      return json(record);
    if (url.searchParams.get("id") === `in.(${orderId})`) {
      assert.match(
        url.searchParams.get("select"),
        /verified_payment:payments!payments_order_id_fkey/,
      );
      assert.match(
        url.searchParams.get("select"),
        /latest_payment:payments!payments_order_id_fkey/,
      );
      assert.equal(
        url.searchParams.get("verified_payment.status"),
        "eq.verified",
      );
      assert.equal(url.searchParams.get("latest_payment.limit"), "1");
      assert.match(
        url.searchParams.get("latest_payment.order"),
        /^created_at\.desc/,
      );
      const [payment] = related.payments;
      const summary = payment && {
        id: payment.id,
        status: payment.status,
        transaction_id: payment.transaction_id,
      };
      return json([
        {
          id: orderId,
          verified_payment: summary?.status === "verified" ? [summary] : [],
          latest_payment: !summary
            ? []
            : orderPaymentVerified
              ? [
                  {
                    id: "00000000-0000-4000-8000-000000000005",
                    status: "rejected",
                    transaction_id: "OLD-ATTEMPT",
                  },
                ]
              : [summary],
        },
      ]);
    }
    return json([record]);
  }
  if (url.pathname === "/rest/v1/order_items" && id === adminId)
    return json(receiptFixture().related.items);
  if (url.pathname === "/rest/v1/rpc/customer_receiptable_orders" && id === customerId)
    return json(orderPaymentVerified && receiptPaymentHistory ? [{ order_id: orderId }] : []);
  if (
    url.pathname === "/rest/v1/rpc/customer_order_receipt" &&
    id === customerId
  ) {
    if (!customerReceiptInstalled) return json({ code: "PGRST202" }, 404);
    let raw = "";
    for await (const chunk of req) raw += chunk;
    if (JSON.parse(raw).p_id !== orderId) return json({ code: "P0002" }, 404);
    return json(receiptFixture());
  }
  if (url.pathname === "/rest/v1/rpc/cms_set_order_status" && id === adminId) {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw);
    assert.equal(body.p_id, orderId);
    if (body.p_status === "completed" && !orderPaymentVerified)
      return json(
        { code: "23514", message: "Full verified payment is required" },
        400,
      );
    assert.ok(["completed", "not_completed"].includes(body.p_status));
    if (body.p_status === "not_completed") assert.ok(body.p_reason.trim());
    orderStatus = body.p_status;
    return json(null);
  }
  if (
    url.pathname === "/rest/v1/rpc/customer_submit_complaint" &&
    (!id || id === customerId)
  ) {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const input = JSON.parse(raw);
    if (!adminNotices.some((notice) => notice.id === input.p_id)) {
      adminNotices.unshift({
        id: input.p_id,
        admin_id: adminId,
        kind: "complaint",
        record_id: input.p_id,
        title:
          id === customerId
            ? "Complaint from Paying Customer"
            : "Complaint from Anonymous",
        message: input.p_message,
        is_read: false,
        created_at: "2026-12-05T09:10:00+00:00",
      });
    }
    return json(input.p_id);
  }
  if (url.pathname === "/rest/v1/customer_complaints" && id === adminId) {
    assert.equal(
      url.searchParams.get("select"),
      "id,message,created_at,customer:users!customer_complaints_user_id_fkey(name,image_url)",
    );
    const record = url.searchParams.get("id");
    const complaints = adminNotices
      .filter(
        (notice) =>
          notice.kind === "complaint" &&
          (!record || record === `eq.${notice.record_id}`),
      )
      .map(({ record_id, message, created_at }) => ({
        id: record_id,
        message,
        created_at,
        customer:
          record_id === guestComplaint.id
            ? null
            : { name: "Paying Customer", image_url: "/pookie.png" },
      }));
    res.setHeader(
      "Content-Range",
      `0-${complaints.length - 1}/${complaints.length}`,
    );
    return json(complaints);
  }
  if (
    url.pathname === "/rest/v1/rpc/cms_notification_summary" &&
    id === adminId
  ) {
    const { id: noticeId, created_at, is_read } = adminNotices[0];
    return json({
      newest: { id: noticeId, created_at, is_read },
      counts: {
        notifications: adminNotices.filter((notice) => !notice.is_read).length,
        orders: adminNotices.filter(
          (notice) => !notice.is_read && notice.kind === "order",
        ).length,
        "custom-orders": 0,
        payments: 0,
      },
    });
  }
  if (url.pathname === "/rest/v1/cms_notifications" && id === adminId) {
    if (url.searchParams.get("admin_id") !== `eq.${adminId}`)
      return json({ code: "42501" }, 403);
    if (req.method === "PATCH") {
      let raw = "";
      for await (const chunk of req) raw += chunk;
      assert.deepEqual(JSON.parse(raw), { is_read: true });
      assert.equal(url.searchParams.get("is_read"), "eq.false");
      const noticeId = url.searchParams.get("id");
      const through = url.searchParams.get("created_at");
      const targets = adminNotices.filter((notice) =>
        through?.startsWith("lte.")
          ? Date.parse(notice.created_at) <= Date.parse(through.slice(4))
          : `eq.${notice.id}` === noticeId,
      );
      for (const notice of targets) notice.is_read = true;
      res.writeHead(204).end();
      return;
    }
    const rows =
      url.searchParams.get("is_read") === "eq.false"
        ? adminNotices.filter((notice) => !notice.is_read)
        : adminNotices;
    res.setHeader(
      "Content-Range",
      rows.length ? `0-${rows.length - 1}/${rows.length}` : "*/0",
    );
    return json(rows);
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
  assert.match(html, /<h1[^>]*>Admin sign in<\/h1>/);
  assert.match(html, /alt="Tas Made"/);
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
    "complaints",
    "additional",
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
    "notifications",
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
  const publicComplaintPage = await request("/complaint");
  assert.equal(publicComplaintPage.status, 200);
  assert.match(await publicComplaintPage.text(), /What happened\?/);
  assert.equal(
    (
      await request("/api/auth/complaints", "POST", guestComplaint, {
        Origin: "https://example.invalid",
      })
    ).status,
    403,
  );
  assert.equal(
    (await request("/api/auth/complaints", "POST", guestComplaint)).status,
    200,
  );
  let result = await request("/api/auth/session", "POST", {
    email: "customer@example.invalid",
    password: "local-integration-test",
  });
  assert.equal(
    (await request("/api/cms/notifications?view=summary")).status,
    401,
  );
  const complaint = await request("/complaint");
  assert.match(await complaint.text(), /What happened\?/);
  const body = {
    id: complaintId,
    message: "My parcel was damaged.",
  };
  assert.equal(
    (
      await request("/api/auth/complaints", "POST", {
        ...body,
        message: "short",
      })
    ).status,
    400,
  );
  const spamComplaint = await request("/api/auth/complaints", "POST", {
    ...body, message: "spam spam spam spam",
  });
  assert.equal(spamComplaint.status, 400);
  assert.match((await spamComplaint.json()).error, /keyboard spam/);
  assert.equal(
    (await request("/api/auth/complaints", "POST", body)).status,
    200,
  );
  assert.equal(result.status, 200);
  const customerCookie = cookie;
  assert.equal((await request("/api/auth/session")).status, 200);
  const receipt = await request(`/api/auth/orders/${orderId}/receipt`);
  assert.equal(receipt.status, 409);
  assert.equal(receipt.headers.get("cache-control"), "private, no-store");
  assert.match((await receipt.json()).error, /after payment verification/);
  assert.doesNotMatch(await (await request("/orders")).text(), /Download receipt/);
  customerReceiptInstalled = false;
  const unavailableReceipt = await request(
    `/api/auth/orders/${orderId}/receipt`,
  );
  assert.equal(unavailableReceipt.status, 503);
  assert.match(
    (await unavailableReceipt.json()).error,
    /temporarily unavailable/,
  );
  customerReceiptInstalled = true;
  assert.equal(
    (await request(`/api/auth/orders/${adminId}/receipt`)).status,
    404,
  );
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
  assert.equal((await request("/api/cms/additional")).status, 401);
  const emailSettingsPath = "/api/cms/notification-email";
  assert.equal((await request(emailSettingsPath)).status, 401);
  assert.equal((await request("/api/internal/cms-notification-email", "POST")).status, 401);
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
  const emailSettings = await request(emailSettingsPath);
  assert.equal(emailSettings.status, 200);
  assert.equal(emailSettings.headers.get("cache-control"), "private, no-store");
  assert.equal((await emailSettings.json()).email, null);
  const email = { adminId, email: "alerts@example.invalid" };
  assert.equal(
    (await request(emailSettingsPath, "PATCH", { ...email, email: "invalid" })).status,
    400,
  );
  assert.equal(
    (await request(emailSettingsPath, "PATCH", { ...email, adminId: customerId })).status,
    403,
  );
  assert.equal(
    (await request(emailSettingsPath, "PATCH", email, { Origin: "https://example.invalid" })).status,
    403,
  );
  const emailSaved = await request(emailSettingsPath, "PATCH", { ...email, email: ` ${email.email} ` });
  assert.equal(emailSaved.status, 200);
  assert.equal((await emailSaved.json()).email, email.email);
  assert.equal((await (await request(emailSettingsPath)).json()).email, email.email);
  const emailDisabled = await request(emailSettingsPath, "PATCH", { ...email, email: null });
  assert.equal(emailDisabled.status, 200);
  assert.equal((await emailDisabled.json()).email, null);
  result = await request("/api/cms/additional");
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { inside: 80, outside: 130, version: 1 });
  const newRates = { inside: 92.75, outside: 150, version: 1 };
  assert.equal(
    (await request("/api/cms/additional", "PATCH", { ...newRates, inside: -1 })).status,
    400,
  );
  assert.equal(
    (await request("/api/cms/additional", "PATCH", newRates, { Origin: "https://example.invalid" })).status,
    403,
  );
  result = await request("/api/cms/additional", "PATCH", newRates);
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { ...newRates, version: 2 });
  assert.equal(
    (await request("/api/cms/additional", "PATCH", newRates)).status,
    409,
  );
  assert.deepEqual(await (await request("/api/cms/additional")).json(), {
    ...newRates,
    version: 2,
  });
  for (const [section, title, icon] of [
    ["dashboard", "Dashboard", "layout-dashboard"],
    ["products", "Products", "package"],
    ["reels", "Reels", "video"],
    ["categories", "Categories", "tags"],
    ["users", "Customers", "users"],
    ["orders", "Orders", "clipboard-list"],
    ["payments", "Payments", "credit-card"],
    ["custom-orders", "Custom requests", "message-square-text"],
    ["payment-methods", "Receiving accounts", "wallet"],
    ["analytics", "Analytics", "chart-no-axes-combined"],
    ["notifications", "Notifications", "bell"],
    ["complaints", "Complaints", "message-square-warning"],
    ["additional", "Additional", "truck"],
    ["profile", "My profile", "user-round"],
  ]) {
    const page = await request(`/cms/${section}`);
    assert.equal(page.status, 200, `Admin page renders: ${section}`);
    const pageHtml = await page.text();
    assert.match(pageHtml, /Local test admin/);
    const heading = pageHtml.match(/<h1\b[^>]*>.*?<\/h1>/s)?.[0];
    assert.ok(heading, `Page heading renders: ${section}`);
    assert.match(heading, new RegExp(`<span>${title}</span>`));
    assert.match(
      heading,
      new RegExp(
        `<svg\\b(?=[^>]*\\blucide-${icon}\\b)(?=[^>]*aria-hidden="true")`,
      ),
    );
    assert.doesNotMatch(
      pageHtml,
      /CMS \/ |A little care for every part of your store\./,
    );
    if (section === "dashboard") {
      const header = pageHtml.match(/<header\b[^>]*>.*?<\/header>/s)?.[0];
      assert.ok(header);
      assert.match(header, /aria-label="Open CMS menu"/);
      assert.match(header, /aria-label="View storefront \(opens in a new tab\)"/);
      assert.doesNotMatch(header, /lucide-arrow-up-right/);
      const sidebar = pageHtml.match(/<aside\b[^>]*>.*?<\/aside>/s)?.[0];
      assert.ok(sidebar);
      assert.match(sidebar, />Store management<\/span>/);
      assert.match(
        sidebar,
        /<button\b(?=[^>]*aria-label="Settings")(?=[^>]*aria-haspopup="menu")(?=[^>]*aria-expanded="false")/,
      );
      assert.doesNotMatch(sidebar, /aria-label="Sign out"|lucide-log-out/);
      assert.doesNotMatch(sidebar, />\s*(?:STORE MANAGEMENT|Settings|Sign out)\s*</);
      assert.match(
        header,
        /<button\b(?=[^>]*aria-label="Notifications")(?=[^>]*aria-haspopup="dialog")(?=[^>]*aria-expanded="false")/,
      );
      assert.doesNotMatch(
        header,
        />Notifications<|href="\/cms\/notifications"/,
      );
    }
  }
  result = await request("/api/cms/products");
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("cache-control"), "private, no-store");
  assert.deepEqual((await result.json()).rows, []);
  const inbox = await (await request("/api/cms/notifications")).json();
  assert.deepEqual(
    inbox.rows.map((notice) => notice.kind),
    ["complaint", "complaint", "order"],
  );
  assert.equal(inbox.rows[0].message, body.message);
  assert.equal(inbox.rows[1].message, guestComplaint.message);
  assert.equal(inbox.rows[0].title, "Complaint from Paying Customer");
  assert.equal(inbox.rows[1].title, "Complaint from Anonymous");
  const complaints = await (await request("/cms/complaints")).text();
  assert.match(complaints, /Anonymous/);
  assert.match(complaints, /<h2[^>]*>Paying Customer<\/h2>/);
  assert.match(complaints, /<img\b[^>]*src="\/pookie\.png"/);
  assert.ok(complaints.includes(body.message));
  assert.ok(complaints.includes(guestComplaint.message));
  const detail = await (
    await request(`/cms/complaints?record=${guestComplaint.id}`)
  ).text();
  assert.ok(detail.includes(guestComplaint.message));
  assert.ok(!detail.includes(body.message));
  assert.match(detail, /<h2[^>]*>Anonymous<\/h2>/);
  assert.doesNotMatch(detail, /Paying Customer|src="\/pookie\.png"/);
  const mark = { by: "id", adminId, id: cmsNoticeId };
  assert.equal(
    (
      await request("/api/cms/notifications", "PATCH", mark, {
        Origin: "https://example.invalid",
      })
    ).status,
    403,
  );
  assert.equal(
    (await request("/api/cms/notifications", "PATCH", mark)).status,
    200,
  );
  const notificationSummary = await (
    await request("/api/cms/notifications?view=summary")
  ).json();
  assert.deepEqual(notificationSummary.counts, {
    notifications: 2,
    orders: 0,
    "custom-orders": 0,
    payments: 0,
  });
  const unreadPath = "/api/cms/notifications?view=unread";
  const unread = await (await request(unreadPath)).json();
  assert.equal(unread.total, 2);
  assert.deepEqual(
    unread.rows.map((notice) => notice.id),
    inbox.rows.slice(0, 2).map((notice) => notice.id),
  );
  assert.equal(
    (
      await request("/api/cms/notifications", "PATCH", {
        by: "all",
        adminId,
        through: unread.rows[0].created_at,
      })
    ).status,
    200,
  );
  assert.deepEqual(await (await request(unreadPath)).json(), {
    rows: [],
    total: 0,
    pageSize: 20,
  });
  const history = await (await request("/api/cms/notifications")).json();
  assert.equal(history.total, 3);
  assert.ok(history.rows.every((notice) => notice.is_read));
  result = await request("/api/cms/payments?status=pending");
  assert.equal(result.status, 200);
  const paymentList = await result.json();
  assert.equal(paymentList.rows[0].order_number, "TAS-LOCAL-ORDER");
  assert.equal(
    paymentList.rows[0].order_id,
    "00000000-0000-4000-8000-000000000004",
  );
  assert.equal(paymentList.rows[0].status, "pending");
  assert.equal(paymentList.rows[0].receiver_number, "01700000000");
  assert.equal(paymentList.rows[0].sender_number, "01800000000");
  assert.deepEqual(paymentList.rows[0].sender_profile, {
    name: "Paying Customer",
    image_url: "/pookie.png",
  });
  result = await request("/api/cms/orders?orderNumber=TAS-LOCAL-ORDER");
  assert.equal(result.status, 200);
  const visibleOrders = (await result.json()).rows;
  assert.deepEqual(
    visibleOrders.map((order) => order.order_number),
    ["TAS-LOCAL-ORDER"],
  );
  assert.equal(visibleOrders[0].customer_phone, "01900000000");
  assert.deepEqual(visibleOrders[0].customer_profile, {
    image_url: "/pookie.png",
  });
  const payment = visibleOrders[0].payment;
  assert.deepEqual(payment, {
    id: paymentList.rows[0].id,
    status: "pending",
    transaction_id: paymentList.rows[0].transaction_id,
  });
  result = await request(`/api/cms/payments/${payment.id}`);
  assert.equal(result.status, 200);
  const paymentDetail = await result.json();
  assert.equal(
    paymentDetail.related.order.order_number,
    visibleOrders[0].order_number,
  );
  assert.equal(paymentDetail.record.transaction_id, payment.transaction_id);
  receiptPaymentHistory = false;
  result = await request("/api/cms/orders?orderNumber=TAS-LOCAL-ORDER");
  assert.equal((await result.json()).rows[0].payment, null);
  receiptPaymentHistory = true;
  result = await request(`/api/cms/orders/${orderId}`);
  assert.equal(result.status, 200);
  const orderDetail = await result.json();
  assert.equal(
    orderDetail.record.delivery_address,
    "12 Example Road\nধানমন্ডি, ঢাকা",
  );
  assert.equal(orderDetail.related.items.length, 2);
  assert.equal(orderDetail.related.payments[0].transaction_id, "TASBKASH01");
  const cmsReceiptPath = `/api/cms/orders/${orderId}/receipt`;
  assert.equal((await request(cmsReceiptPath)).status, 409);
  result = await request(`/api/cms/orders/${orderId}`, "PATCH", {
    status: "completed",
    reason: "",
  });
  assert.equal(result.status, 409);
  assert.match((await result.json()).error, /Verify the full payment/);
  result = await request(`/api/cms/orders/${orderId}`, "PATCH", {
    status: "not_completed",
    reason: "",
  });
  assert.equal(result.status, 400);
  result = await request(`/api/cms/orders/${orderId}`, "PATCH", {
    status: "not_completed",
    reason: "Customer requested cancellation.",
  });
  assert.equal(result.status, 200, await result.text());
  assert.equal(orderStatus, "not_completed");
  orderStatus = "pending";
  orderPaymentVerified = true;
  const customerReceipt = await request(`/api/auth/orders/${orderId}/receipt`);
  assert.equal(customerReceipt.status, 200);
  assert.equal((await customerReceipt.json()).record.order_number, "TAS-LOCAL-ORDER");
  assert.match(await (await request("/orders")).text(), /Download receipt/);
  const cmsReceipt = await request(cmsReceiptPath);
  assert.equal(cmsReceipt.status, 200);
  assert.equal((await cmsReceipt.json()).related.payments[0].status, "verified");
  result = await request(
    "/api/cms/orders?orderNumber=TAS-LOCAL-ORDER&paymentStatus=verified",
  );
  assert.equal(result.status, 200);
  assert.deepEqual((await result.json()).rows[0].payment, {
    ...payment,
    status: "verified",
  });
  result = await request(`/api/cms/orders/${orderId}`, "PATCH", {
    status: "completed",
    reason: "",
  });
  assert.equal(result.status, 200, await result.text());
  assert.equal(orderStatus, "completed");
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
    "CMS HTTP integration passed: access control, CSRF, login/logout, admin pages, anonymous complaints, no-store responses, validation. Local stub only.",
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
