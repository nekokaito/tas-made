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
  data: name === "cms_claim_notification_email" ? job : true,
  error: null,
}));
mock.module("@supabase/supabase-js", () => ({ createClient: () => ({ rpc }) }));
const { POST } =
  await import("@/app/api/internal/cms-notification-email/route");

const env = {
  CMS_NOTIFICATION_EMAIL_WORKER_SECRET: "local-test-only-worker-token-00000000",
  SUPABASE_SECRET_KEY: "local-test-only-db-secret",
  RESEND_API_KEY: "local-test-only-email-key",
  CMS_NOTIFICATION_FROM_EMAIL: "cms@example.com",
  CMS_NOTIFICATION_EMAIL_SITE_URL: "https://tasmade.example.com",
  NEXT_PUBLIC_SUPABASE_URL: "https://local-test-only.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local-test-only-public-key",
};
const original = Object.fromEntries(
  Object.keys(env).map((key) => [key, process.env[key]]),
);
beforeAll(() => Object.assign(process.env, env));
afterAll(() => {
  for (const [key, value] of Object.entries(original)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

const work = (token = env.CMS_NOTIFICATION_EMAIL_WORKER_SECRET) =>
  POST(
    new Request("http://localhost/api/internal/cms-notification-email", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    }),
  );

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
    expect(JSON.parse(init.body)).toEqual({
      from: "cms@example.com",
      to: ["alerts@example.com"],
      subject: "Tas Made CMS · New order",
      text: `A customer placed an order.\n\nOpen in the CMS: https://tasmade.example.com/cms/orders?record=${alert.recordId}`,
    });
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
