import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { Writable } from "node:stream";

mock.module("server-only", () => ({}));
const customerId = "00000000-0000-4000-8000-000000000001";
const requestId = "00000000-0000-4000-8000-000000000002";
const productId = "00000000-0000-4000-8000-000000000003";
let access,
  rows,
  calls,
  uploads,
  destroyed,
  rpcError,
  uncertainCommit,
  referenceCalls,
  queryError;
let deliveryOptions,
  deliveryRequests,
  deliveryStatuses,
  eagerRequests,
  fetchMock;
const base = {
  id: requestId,
  product_code: "TAS-CS001",
  user_id: customerId,
  title: "Custom cat",
  description: "A blue crochet cat",
  reference_product_id: null,
  is_product_request: false,
  quoted_price: null,
  admin_note: null,
  created_at: new Date().toISOString(),
  accepted_at: null,
  status: "pending",
  reference_image_public_id: null,
};
const client = {
  from(table) {
    const filters = [];
    const matches = (row) => filters.every(([key, value]) =>
      Array.isArray(value) ? value.includes(row[key]) : row[key] === value,
    );
    const result = () => ({
      data:
        table === "users"
          ? { id: customerId }
          : (rows.find(matches) ?? null),
      error: queryError,
    });
    const query = {
      select: () => query,
      eq: (key, value) => {
        filters.push([key, value]);
        return query;
      },
      in: (key, values) => {
        filters.push([key, values]);
        return query;
      },
      order: () => query,
      maybeSingle: async () => result(),
      single: async () => result(),
      range: async (start, end) => ({
        data: rows
          .filter(matches)
          .slice(start, end + 1),
        error: queryError,
      }),
    };
    return query;
  },
  async rpc(name, args) {
    calls.push({ name, args });
    if (!rpcError || uncertainCommit) {
      if (name === "customer_submit_request")
        rows.push({
          ...base,
          id: args.p_id,
          reference_image_public_id: args.p_image_public_id,
        });
      else if (name === "customer_request_product") {
        rows.push({
          ...base,
          title: "Crochet cat",
          reference_product_id: args.p_product_id,
          is_product_request: true,
        });
      } else
        rows = rows.map((row) =>
          row.id === args.p_id ? { ...row, status: args.p_status } : row,
        );
    }
    return { data: name === "customer_request_product" ? requestId : args.p_id, error: rpcError };
  },
};
mock.module("../lib/auth/customer", () => ({
  requireCustomer: async () => {
    if (access !== 200) {
      const { AuthError } = await import("../lib/auth/http");
      throw new AuthError(access, "Account unavailable");
    }
    return { supabase: client, customer: { id: customerId } };
  },
}));
mock.module("../lib/cloudinary", () => ({
  getCloudinary: () => ({
    uploader: {
      upload_stream(options, done) {
        uploads.push(options);
        return new Writable({
          write(_chunk, _encoding, callback) {
            callback();
          },
          final(callback) {
            done(null, {
              public_id: options.public_id,
              secure_url: "https://example.invalid/private",
            });
            callback();
          },
        });
      },
      destroy: async (id, options) => {
        destroyed.push({ id, options });
        return { result: "ok" };
      },
      explicit: async (id, options) => {
        eagerRequests.push({ id, options });
        return {};
      },
    },
    api: {
      resource: async () => {
        referenceCalls++;
        return { format: "png" };
      },
    },
    utils: {
      private_download_url: () =>
        "https://example.invalid/short-lived-reference",
    },
    url: (id, options) => {
      referenceCalls++;
      deliveryOptions.push({ id, options });
      return `https://res.cloudinary.com/test/image/authenticated/s--signature--/w_${options.width ?? "original"}/${id}`;
    },
  }),
}));
const { GET, POST, PATCH } = await import("../app/api/custom-orders/route");
const { GET: reference } =
  await import("../app/api/custom-orders/[id]/reference/route");
const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1]);
function submit(input = {}, image = null, origin = "http://localhost") {
  const form = new FormData();
  form.set(
    "data",
    JSON.stringify({
      id: requestId,
      title: base.title,
      description: base.description,
      referenceProductId: null,
      ...input,
    }),
  );
  if (image) form.set("image", image);
  return new Request("http://localhost/api/custom-orders", {
    method: "POST",
    headers: { Origin: origin },
    body: form,
  });
}
const decision = (input) =>
  new Request("http://localhost/api/custom-orders", {
    method: "PATCH",
    headers: { Origin: "http://localhost", "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

const requestProduct = (body, origin = "http://localhost") =>
  new Request("http://localhost/api/custom-orders", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

test("customers can request an out-of-stock product without sending a picture or price", async () => {
  expect((await POST(requestProduct({ productId }, "https://other.test"))).status).toBe(403);
  expect((await POST(requestProduct({ productId: "invalid" }))).status).toBe(400);
  expect((await POST(requestProduct({ productId, price: 1 }))).status).toBe(400);
  access = 401;
  expect((await POST(requestProduct({ productId }))).status).toBe(401);
  expect(calls).toEqual([]);

  access = 200;
  const submitted = await POST(requestProduct({ productId }));
  expect(submitted.status).toBe(200);
  expect(await submitted.json()).toMatchObject({
    customerId,
    order: { reference_product_id: productId, is_product_request: true, hasImage: false },
  });
  expect(calls).toEqual([
    { name: "customer_request_product", args: { p_product_id: productId } },
  ]);
  expect(uploads).toEqual([]);

  rows.push(
    { ...base, reference_product_id: productId, user_id: "other", is_product_request: true },
    { ...base, reference_product_id: productId, status: "rejected", is_product_request: true },
    { ...base, reference_product_id: productId },
  );
  const existing = await GET(new Request(`http://localhost/api/custom-orders?product=${productId}`));
  expect((await existing.json()).orders).toEqual([
    expect.objectContaining({ is_product_request: true, status: "pending" }),
  ]);

  rpcError = { code: "P0001" };
  const restocked = await POST(requestProduct({ productId }));
  expect(restocked.status).toBe(409);
  expect((await restocked.json()).error).toContain("back in stock");
});
beforeEach(() => {
  access = 200;
  rows = [];
  calls = [];
  uploads = [];
  destroyed = [];
  rpcError = null;
  uncertainCommit = false;
  referenceCalls = 0;
  queryError = null;
  deliveryOptions = [];
  deliveryRequests = [];
  deliveryStatuses = [];
  eagerRequests = [];
  fetchMock = spyOn(globalThis, "fetch").mockImplementation(
    async (url, options) => {
      deliveryRequests.push({ url, options });
      const status = deliveryStatuses.shift() ?? 200;
      if (status === "timeout") throw new Error("Local timeout");
      return new Response(png, {
        status,
        headers: {
          "Content-Type": status === 200 ? "image/webp" : "text/plain",
        },
      });
    },
  );
});
afterEach(() => fetchMock.mockRestore());

test("customer APIs reject guests, blocked accounts, admins and cross-origin writes", async () => {
  for (access of [401, 403]) {
    expect((await POST(submit())).status).toBe(access);
    expect(
      (await GET(new Request("http://localhost/api/custom-orders"))).status,
    ).toBe(access);
    expect(
      (await PATCH(decision({ id: requestId, status: "accepted" }))).status,
    ).toBe(access);
    expect(
      (
        await reference(new Request("http://localhost"), {
          params: Promise.resolve({ id: requestId }),
        })
      ).status,
    ).toBe(access);
  }
  access = 200;
  expect(
    (await POST(submit({}, null, "http://elsewhere.invalid"))).status,
  ).toBe(403);
  expect(calls).toEqual([]);
  expect(uploads).toEqual([]);
});

test("submissions validate fields and reject customer-controlled prices and statuses", async () => {
  for (const image of [null, new File([], "empty.png")]) {
    const response = await POST(submit({}, image));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe(
      "Add a reference picture before sending your request.",
    );
  }
  const spam = await POST(submit({ description: "qwerty qwerty qwerty qwerty" }, new File([png], "reference.png")));
  expect(spam.status).toBe(400);
  expect((await spam.json()).error).toContain("request description");
  expect(uploads).toEqual([]);
  for (const input of [
    { title: " " },
    { description: "Short" },
    { status: "accepted" },
    { quoted_price: 1 },
    { user_id: customerId },
    { referenceProductId: "invalid" },
  ]) {
    expect((await POST(submit(input))).status).toBe(400);
  }
  expect(calls).toEqual([]);
  expect((await POST(submit({}, new File(["fake"], "fake.png")))).status).toBe(
    400,
  );
  expect(
    (
      await POST(
        submit(
          {},
          new File([new Uint8Array(4 * 1024 * 1024 + 1)], "large.png"),
        ),
      )
    ).status,
  ).toBe(413);
  expect(uploads).toEqual([]);
});

test("submission stores a private reference and returns a pending account-owned request without delivery secrets", async () => {
  const response = await POST(submit({}, new File([png], "reference.png")));
  expect(response.status).toBe(200);
  const data = await response.json();
  expect(data.customerId).toBe(customerId);
  expect(data.order.status).toBe("pending");
  expect(data.order.product_code).toBe("TAS-CS001");
  expect(data.order.hasImage).toBe(true);
  expect(data.order.reference_image_public_id).toBeUndefined();
  expect(uploads[0].type).toBe("authenticated");
  expect(uploads[0].eager).toEqual([
    { crop: "limit", width: 256, quality: "auto:eco", format: "webp" },
    { crop: "limit", width: 640, quality: "auto:eco", format: "webp" },
  ]);
  expect(calls[0].args.p_image_public_id).toBe(
    `tasmade/custom-orders/${customerId}/${requestId}`,
  );
  expect(destroyed).toEqual([]);
  expect(
    (await POST(submit({}, new File([png], "reference.png")))).status,
  ).toBe(200);
  expect(calls.length).toBe(1);
  expect(uploads.length).toBe(1);
});

test("failed database writes clean new references but preserve an uncertain committed request", async () => {
  rpcError = { code: "LOCAL_FAILURE" };
  expect(
    (await POST(submit({}, new File([png], "reference.png")))).status,
  ).toBe(503);
  expect(destroyed[0].options.type).toBe("authenticated");
  destroyed = [];
  uncertainCommit = true;
  expect(
    (await POST(submit({}, new File([png], "reference.png")))).status,
  ).toBe(503);
  expect(destroyed).toEqual([]);
});

test("listing returns all owned requests across database batches without pagination controls", async () => {
  rows = Array.from({ length: 501 }, (_, index) => ({
    ...base,
    id: String(index),
  }));
  rows.push({ ...base, user_id: "other", id: "other" });
  const data = await (
    await GET(new Request("http://localhost/api/custom-orders"))
  ).json();
  expect(data.orders.length).toBe(501);
  expect(data.orders.at(-1).id).toBe("500");
  expect(data.hasMore).toBeUndefined();
  expect(data.page).toBeUndefined();
  queryError = { code: "LOCAL_FAILURE" };
  expect(
    (await GET(new Request("http://localhost/api/custom-orders"))).status,
  ).toBe(503);
});

test("only accept and decline decisions reach the transactional quote function", async () => {
  rows = [{ ...base, status: "quoted", quoted_price: 100 }];
  for (const status of ["quoted", "pending", "rejected", "ordered"]) {
    expect((await PATCH(decision({ id: requestId, status }))).status).toBe(400);
  }
  expect(calls).toEqual([]);
  expect(
    (
      await PATCH(
        decision({ id: requestId, status: "accepted", quoted_price: 1 }),
      )
    ).status,
  ).toBe(400);
  expect(
    (await PATCH(decision({ id: requestId, status: "accepted" }))).status,
  ).toBe(200);
  expect(calls[0]).toEqual({
    name: "customer_review_quote",
    args: { p_id: requestId, p_status: "accepted" },
  });
  rpcError = { code: "40001" };
  expect(
    (await PATCH(decision({ id: requestId, status: "declined" }))).status,
  ).toBe(409);
});

test("private reference delivery requires ownership and streams compressed CDN images without exposing signatures", async () => {
  const context = { params: Promise.resolve({ id: requestId }) };
  rows = [
    { ...base, user_id: "other", reference_image_public_id: "private/other" },
  ];
  expect(
    (await reference(new Request("http://localhost"), context)).status,
  ).toBe(404);
  expect(referenceCalls).toBe(0);
  rows = [
    {
      ...base,
      reference_image_public_id: `tasmade/custom-orders/${customerId}/${requestId}`,
    },
  ];
  const response = await reference(new Request("http://localhost"), context);
  expect(response.status).toBe(200);
  expect(response.headers.get("Location")).toBeNull();
  expect(response.headers.get("Content-Type")).toBe("image/webp");
  expect(response.headers.get("Cache-Control")).toContain("no-store");
  expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(png);
  expect(deliveryRequests).toHaveLength(1);
  expect(deliveryRequests[0].url).toStartWith("https://res.cloudinary.com/");
  expect(deliveryOptions[0].options).toMatchObject({
    type: "authenticated",
    sign_url: true,
    crop: "limit",
    width: 640,
    quality: "auto:eco",
    format: "webp",
  });
  expect(eagerRequests).toHaveLength(0);
});

test("reference thumbnails are bounded and originals load only when requested", async () => {
  rows = [{ ...base, reference_image_public_id: "private/reference" }];
  const context = { params: Promise.resolve({ id: requestId }) };
  for (const size of ["thumbnail", "original"]) {
    const response = await reference(
      new Request(
        `http://localhost/api/custom-orders/${requestId}/reference?size=${size}`,
      ),
      context,
    );
    expect(response.status).toBe(200);
    await response.arrayBuffer();
  }
  expect(deliveryOptions[0].options.width).toBe(256);
  expect(deliveryOptions[1].options.width).toBeUndefined();
  expect(deliveryOptions[1].options.quality).toBeUndefined();
  const invalid = await reference(
    new Request("http://localhost/?size=99999"),
    context,
  );
  expect(invalid.status).toBe(400);
  expect(deliveryRequests).toHaveLength(2);
});

test("admin thumbnails are small compressed WebP images", async () => {
  const { requestImagePreview } = await import("../lib/custom-request-media");
  const response = await requestImagePreview(
    "private/reference",
    "admin-thumbnail",
  );
  expect(response.status).toBe(200);
  await response.arrayBuffer();
  expect(deliveryOptions[0].options).toMatchObject({
    width: 128,
    quality: 40,
    format: "webp",
    type: "authenticated",
    sign_url: true,
  });
});

test("older private images generate a missing derivative once before retrying delivery", async () => {
  rows = [{ ...base, reference_image_public_id: "private/reference" }];
  deliveryStatuses = [401, 200];
  const response = await reference(new Request("http://localhost"), {
    params: Promise.resolve({ id: requestId }),
  });
  expect(response.status).toBe(200);
  await response.arrayBuffer();
  expect(deliveryRequests).toHaveLength(2);
  expect(eagerRequests).toEqual([
    {
      id: "private/reference",
      options: {
        type: "authenticated",
        resource_type: "image",
        eager: [
          { crop: "limit", width: 640, quality: "auto:eco", format: "webp" },
        ],
      },
    },
  ]);
});

test("CDN failures return a useful error without falling back to uncompressed downloads", async () => {
  rows = [{ ...base, reference_image_public_id: "private/reference" }];
  for (const status of [500, 401, "timeout"]) {
    deliveryStatuses = [status, status];
    const response = await reference(new Request("http://localhost"), {
      params: Promise.resolve({ id: requestId }),
    });
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      error: "Reference image unavailable. Please retry.",
    });
  }
});
