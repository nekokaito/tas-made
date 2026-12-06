import { afterAll, beforeAll, expect, mock, spyOn, test } from "bun:test";

mock.module("server-only", () => ({}));
const alert = {
  id: "00000000-0000-4000-8000-000000000011",
  leaseId: "00000000-0000-4000-8000-000000000012",
  recordId: "00000000-0000-4000-8000-000000000013",
  email: "alerts@example.com",
  kind: "order",
  title: "New order",
  message: "A customer placed an order.",
};
let job = alert;
const rpc = mock(async (name) => ({
  data: name.includes("_claim_") ? job : true,
  error: null,
}));
mock.module("@supabase/supabase-js", () => ({ createClient: () => ({ rpc }) }));
const { POST } =
  await import("@/app/api/internal/cms-notification-email/route");

const env = {
  CMS_NOTIFICATION_EMAIL_WORKER_SECRET: "local-test-only-worker-token-00000000",
  SUPABASE_SECRET_KEY: "local-test-only-db-secret",
  CMS_NOTIFICATION_EMAIL_PROVIDER: "resend",
  RESEND_API_KEY: "local-test-only-email-key",
  CMS_NOTIFICATION_FROM_EMAIL: "cms@example.com",
  CMS_NOTIFICATION_EMAIL_SITE_URL: "https://tasmade.example.com",
  NEXT_PUBLIC_SUPABASE_URL: "https://local-test-only.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local-test-only-public-key",
};
const gmailEnv = {
  CMS_NOTIFICATION_EMAIL_PROVIDER: "gmail",
  CMS_NOTIFICATION_FROM_EMAIL: "sender@gmail.com",
  CMS_NOTIFICATION_GMAIL_CLIENT_ID: "local-client-id",
  CMS_NOTIFICATION_GMAIL_CLIENT_SECRET: "local-client-secret",
  CMS_NOTIFICATION_GMAIL_REFRESH_TOKEN: "local-refresh-token",
};
const original = Object.fromEntries(
  Object.keys({ ...env, ...gmailEnv }).map((key) => [key, process.env[key]]),
);
beforeAll(() => Object.assign(process.env, env));
afterAll(() => {
  for (const [key, value] of Object.entries(original)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

const work = (token = env.CMS_NOTIFICATION_EMAIL_WORKER_SECRET, query = "") =>
  POST(
    new Request(
      `http://localhost/api/internal/cms-notification-email${query}`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      },
    ),
  );

test("customer Gmail sends each order or account notification to the claimed recipient", async () => {
  Object.assign(process.env, gmailEnv);
  const provider = spyOn(globalThis, "fetch");
  try {
    for (const [
      title,
      orderId,
      orderStatus,
      receiptAvailable,
      button,
      path,
    ] of [
      [
        "Order placed",
        alert.recordId,
        "pending",
        false,
        "View your order",
        `/orders?order=${alert.recordId}`,
      ],
      [
        "Payment verified",
        alert.recordId,
        "pending",
        true,
        "Download your Tas Made receipt (PDF)",
        `/orders?order=${alert.recordId}`,
      ],
      [
        "Order completed",
        alert.recordId,
        "completed",
        true,
        "Download your Tas Made receipt (PDF)",
        `/orders?order=${alert.recordId}`,
      ],
      [
        "Order not completed",
        alert.recordId,
        "not_completed",
        false,
        "View your order",
        `/orders?order=${alert.recordId}`,
      ],
      [
        "Account notification",
        null,
        null,
        false,
        "View your notifications",
        "/profile#notifications",
      ],
    ]) {
      job = {
        ...alert,
        email: "customer@example.com",
        title,
        orderId,
        orderStatus,
        customOrderId: null,
        receiptAvailable,
      };
      provider
        .mockClear()
        .mockResolvedValueOnce(Response.json({ access_token: "fake-access" }))
        .mockResolvedValueOnce(Response.json({ id: "customer-email" }));
      rpc.mockClear();
      expect(
        await (await work(undefined, "?audience=customer")).json(),
      ).toEqual({ processed: true, outcome: "sent" });
      expect(rpc).toHaveBeenNthCalledWith(
        1,
        "customer_claim_notification_email",
      );
      expect(rpc.mock.calls.at(-1)[0]).toBe(
        "customer_finish_notification_email",
      );
      const raw = Buffer.from(
        JSON.parse(provider.mock.calls[1][1].body).raw,
        "base64url",
      ).toString();
      expect(raw).toContain("To: customer@example.com\r\n");
      const htmlBase64 = raw
        .split(
          "Content-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n",
        )[1]
        .split("\r\n--")[0];
      const html = Buffer.from(htmlBase64, "base64").toString();
      expect(html).toContain(`>${title}</h1>`);
      expect(html).toContain(`href="https://tasmade.example.com${path}"`);
      expect(html).toContain(`>${button}</a>`);
      expect(html.includes("after payment verification")).toBe(
        orderStatus === "pending" && !receiptAvailable,
      );
    }
  } finally {
    provider.mockRestore();
    job = alert;
    Object.assign(process.env, env);
  }
});

test("the worker uses a stable provider key and records acceptance for the claimed alert", async () => {
  const provider = spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({ id: "local-email" }),
  );
  rpc.mockClear();
  try {
    expect(await (await work()).json()).toEqual({
      processed: true,
      outcome: "sent",
    });
    const [[url, init]] = provider.mock.calls;
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers["Idempotency-Key"]).toBe(
      `cms-notification/${alert.id}`,
    );
    const { html, ...email } = JSON.parse(init.body);
    expect(email).toEqual({
      from: "cms@example.com",
      to: ["alerts@example.com"],
      subject: "Tas Made CMS · New order",
      text: `A customer placed an order.\n\nOpen in the CMS: https://tasmade.example.com/cms/orders?record=${alert.recordId}`,
    });
    expect(html).toContain('<html lang="en">');
    expect(html).toContain("background-color:#cdaecc;padding:24px 16px");
    expect(html).toContain("background-color:#efdae3");
    expect(html).toContain("background-size:18px 18px");
    expect(html).toContain("background-color:#eee2f0;border:1px solid #d9c4dd");
    expect(html).toContain(">New order</h1>");
    expect(html).toContain(">A customer placed an order.</td>");
    expect(html).toContain(
      `href="https://tasmade.example.com/cms/orders?record=${alert.recordId}"`,
    );
    expect(html).toContain(">Open in the CMS</a>");
    expect(rpc).toHaveBeenLastCalledWith("cms_finish_notification_email", {
      p_id: alert.id,
      p_lease_id: alert.leaseId,
      p_outcome: "sent",
      p_delay: 0,
      p_error: null,
    });
  } finally {
    provider.mockRestore();
  }
});

test("quota and uncertain responses are deferred and never recorded as sent", async () => {
  const provider = spyOn(globalThis, "fetch");
  try {
    provider.mockResolvedValueOnce(
      Response.json(
        { name: "daily_quota_exceeded" },
        {
          status: 429,
          headers: { "Retry-After": "7200" },
        },
      ),
    );
    expect(await (await work()).json()).toEqual({
      processed: true,
      outcome: "retry",
    });
    expect(rpc.mock.calls.at(-1)[1]).toMatchObject({ p_delay: 7200 });
    provider.mockRejectedValueOnce(new Error("Local timeout"));
    expect(await (await work()).json()).toEqual({
      processed: true,
      outcome: "uncertain",
    });
    provider.mockResolvedValueOnce(
      Response.json({ name: "validation_error" }, { status: 422 }),
    );
    expect(await (await work()).json()).toEqual({
      processed: true,
      outcome: "failed",
    });
  } finally {
    provider.mockRestore();
  }
});

test("notification HTML escapes dynamic content and links unknown kinds to the inbox", async () => {
  job = {
    ...alert,
    kind: "unknown",
    title: 'Order <new> & "ready"',
    message: "O'Neil\r\n<img src=x onerror=alert(1)>",
  };
  const provider = spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({ id: "local-email" }),
  );
  try {
    await work();
    const { html } = JSON.parse(provider.mock.calls[0][1].body);
    expect(html).toContain("Order &lt;new&gt; &amp; &quot;ready&quot;");
    expect(html).toContain("O&#39;Neil<br>&lt;img src=x onerror=alert(1)&gt;");
    expect(html).not.toContain("<img");
    expect(html).toContain(
      'href="https://tasmade.example.com/cms/notifications"',
    );
  } finally {
    provider.mockRestore();
    job = alert;
  }
});

test("the worker sends nothing for an invalid token or an empty queue", async () => {
  const provider = spyOn(globalThis, "fetch").mockRejectedValue(
    new Error("Unexpected email"),
  );
  rpc.mockClear();
  job = null;
  try {
    expect((await work("invalid")).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
    expect(await (await work()).json()).toEqual({ processed: false });
    expect(provider).not.toHaveBeenCalled();
  } finally {
    provider.mockRestore();
    job = alert;
  }
});

test("Gmail sends from the authorized account to the admin’s saved address", async () => {
  Object.assign(process.env, gmailEnv);
  job = {
    ...alert,
    title: "A new order 🧶\r\nCrochet",
    message: "New order from Dhaka.",
  };
  const provider = spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(
      Response.json({ access_token: "local-access-token" }),
    )
    .mockResolvedValueOnce(Response.json({ id: "gmail-local-message" }));
  rpc.mockClear();
  try {
    expect(await (await work()).json()).toEqual({
      processed: true,
      outcome: "sent",
    });
    expect(rpc).toHaveBeenNthCalledWith(
      1,
      "cms_claim_gmail_notification_email",
    );
    const [[tokenUrl, tokenInit], [sendUrl, sendInit]] = provider.mock.calls;
    expect(tokenUrl).toBe("https://oauth2.googleapis.com/token");
    expect(Object.fromEntries(tokenInit.body)).toEqual({
      grant_type: "refresh_token",
      client_id: "local-client-id",
      client_secret: "local-client-secret",
      refresh_token: "local-refresh-token",
    });
    expect(sendUrl).toBe(
      "https://gmail.googleapis.com/gmail/v1/users/sender%40gmail.com/messages/send",
    );
    expect(sendInit.headers.Authorization).toBe("Bearer local-access-token");
    const raw = Buffer.from(
      JSON.parse(sendInit.body).raw,
      "base64url",
    ).toString();
    const headerEnd = raw.indexOf("\r\n\r\n");
    const headers = raw.slice(0, headerEnd);
    const body = raw.slice(headerEnd + 4);
    expect(headers).toContain(
      "From: Tas Made <sender@gmail.com>\r\nTo: alerts@example.com",
    );
    const subject = Array.from(
      headers.matchAll(/=\?UTF-8\?B\?([^?]+)\?=/g),
      ([, word]) => Buffer.from(word, "base64").toString(),
    ).join("");
    expect(subject).toBe("Tas Made CMS · A new order 🧶 Crochet");
    const boundary = headers.match(
      /multipart\/alternative; boundary="([^"]+)"/,
    )?.[1];
    expect(boundary).toBe(`cms-notification-${alert.id}`);
    const [preamble, plainPart, htmlPart, close] = body.split(`--${boundary}`);
    expect(preamble).toBe("");
    expect(close).toBe("--\r\n");
    expect(plainPart).toContain("Content-Type: text/plain; charset=UTF-8");
    expect(htmlPart).toContain("Content-Type: text/html; charset=UTF-8");
    const plain = Buffer.from(
      plainPart.split("\r\n\r\n")[1],
      "base64",
    ).toString();
    const html = Buffer.from(
      htmlPart.split("\r\n\r\n")[1],
      "base64",
    ).toString();
    expect(plain).toBe(
      `New order from Dhaka.\n\nOpen in the CMS: https://tasmade.example.com/cms/orders?record=${alert.recordId}`,
    );
    expect(html).toContain("New order from Dhaka.");
    expect(html).toContain(
      `href="https://tasmade.example.com/cms/orders?record=${alert.recordId}"`,
    );
    expect(rpc.mock.calls.at(-1)[1]).toMatchObject({
      p_id: alert.id,
      p_outcome: "sent",
    });
  } finally {
    provider.mockRestore();
    job = alert;
    Object.assign(process.env, env);
  }
});

test("Gmail retries authorization and quota errors without resending unconfirmed mail", async () => {
  Object.assign(process.env, gmailEnv);
  const provider = spyOn(globalThis, "fetch");
  try {
    provider.mockResolvedValueOnce(
      Response.json({ error: "invalid_grant" }, { status: 400 }),
    );
    expect(await (await work()).json()).toEqual({
      processed: true,
      outcome: "retry",
    });
    expect(provider).toHaveBeenCalledTimes(1);
    expect(rpc.mock.calls.at(-1)[1]).toMatchObject({
      p_error: "Check the Gmail authorization for the CMS sender.",
    });

    provider
      .mockResolvedValueOnce(
        Response.json({ access_token: "local-access-token" }),
      )
      .mockResolvedValueOnce(
        Response.json(
          { error: { errors: [{ reason: "userRateLimitExceeded" }] } },
          { status: 403 },
        ),
      );
    expect(await (await work()).json()).toEqual({
      processed: true,
      outcome: "retry",
    });
    expect(rpc.mock.calls.at(-1)[1]).toMatchObject({ p_delay: 3600 });

    provider
      .mockResolvedValueOnce(
        Response.json({ access_token: "local-access-token" }),
      )
      .mockRejectedValueOnce(
        new Error("Connection lost after requesting send"),
      );
    expect(await (await work()).json()).toEqual({
      processed: true,
      outcome: "failed",
    });
    expect(rpc.mock.calls.at(-1)[1].p_error).toContain("Sent folder");
  } finally {
    provider.mockRestore();
    Object.assign(process.env, env);
  }
});
