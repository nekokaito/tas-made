import { beforeEach, expect, mock, test } from "bun:test";
mock.module("server-only", () => ({}));
const customer = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Billu",
  email: "billu@example.com",
  phone: null,
  image_url: null,
  created_at: "2026-11-28T00:00:00Z",
};
let authenticated,
  lookupError,
  profile,
  authError,
  signupSession,
  lastSignup,
  signouts,
  calls;
const client = {
  auth: {
    getClaims: async () => ({
      data: {
        claims: {
          sub: customer.id,
          amr: [{ timestamp: Math.floor(Date.now() / 1000) }],
        },
      },
      error: null,
    }),
    getUser: async () => ({
      data: { user: authenticated ? { id: customer.id } : null },
      error: lookupError,
    }),
    signInWithPassword: async () => {
      calls++;
      if (!authError) authenticated = true;
      return { error: authError };
    },
    signUp: async (input) => {
      calls++;
      lastSignup = input;
      if (signupSession) authenticated = true;
      return { data: { session: signupSession ? {} : null }, error: authError };
    },
    signOut: async () => {
      signouts++;
      authenticated = false;
      return { error: null };
    },
    exchangeCodeForSession: async () => {
      authenticated = true;
      return { error: authError };
    },
    verifyOtp: async () => {
      authenticated = true;
      return { error: authError };
    },
  },
  from: (table) => {
    expect(table).toBe("users");
    return {
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: profile, error: null }),
        }),
      }),
    };
  },
};
mock.module("../lib/supabase/server", () => ({
  createClient: async () => client,
}));
const session = await import("../app/api/auth/session/route");
const cmsSession = await import("../app/api/cms/session/route");
const signup = await import("../app/api/auth/signup/route");
const callback = await import("../app/auth/callback/route");
const credentials = { email: customer.email, password: "my-cozy-password" };
const signupData = {
  ...credentials,
  name: "Billu",
  phone: "01700000000",
  confirmPassword: credentials.password,
};
const request = (path, method, data, origin = "http://localhost") =>
  new Request(`http://localhost${path}`, {
    method,
    headers: { Origin: origin, "Content-Type": "application/json" },
    ...(data ? { body: JSON.stringify(data) } : {}),
  });
beforeEach(() => {
  authenticated = false;
  lookupError = null;
  profile = customer;
  authError = null;
  signupSession = false;
  lastSignup = null;
  signouts = 0;
  calls = 0;
});

test("temporary auth failures preserve login and do not masquerade as expired sessions", async () => {
  authenticated = true;
  for (const [status, expected] of [
    [429, 429],
    [408, 503],
    [0, 503],
    [503, 503],
  ]) {
    lookupError = { status };
    expect((await session.GET()).status).toBe(expected);
    expect((await cmsSession.GET()).status).toBe(expected);
    expect(signouts).toBe(0);
    expect(authenticated).toBe(true);
  }
  lookupError = null;
  expect((await session.GET()).status).toBe(200);
});

test("customer login creates a verified customer session and logout clears it", async () => {
  expect((await session.GET()).status).toBe(401);
  const response = await session.POST(
    request("/api/auth/session", "POST", credentials),
  );
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect((await response.json()).customer).toEqual(customer);
  expect((await session.GET()).status).toBe(200);
  expect(
    (await session.DELETE(request("/api/auth/session", "DELETE"))).status,
  ).toBe(200);
  expect((await session.GET()).status).toBe(401);
});
test("admin, blocked and missing customer profiles cannot use customer login", async () => {
  profile = null; // RLS hides these identities from the users query.
  const response = await session.POST(
    request("/api/auth/session", "POST", credentials),
  );
  expect(response.status).toBe(403);
  expect(signouts).toBe(1);
  expect(authenticated).toBe(false);
});
test("auth mutations reject cross-origin requests before contacting Auth", async () => {
  expect(
    (
      await signup.POST(
        request(
          "/api/auth/signup",
          "POST",
          signupData,
          "https://other.invalid",
        ),
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await session.POST(
        request(
          "/api/auth/session",
          "POST",
          credentials,
          "https://other.invalid",
        ),
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await session.DELETE(
        request("/api/auth/session", "DELETE", null, "https://other.invalid"),
      )
    ).status,
  ).toBe(403);
  expect(calls).toBe(0);
});
test("signup uses real Auth signup with safe customer-only metadata and supports confirmation", async () => {
  const response = await signup.POST(
    request("/api/auth/signup", "POST", signupData),
  );
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ confirmationRequired: true });
  expect(lastSignup.options.data).toEqual({
    customer_signup: true,
    name: "Billu",
    phone: "01700000000",
  });
  expect(lastSignup.options.emailRedirectTo).toBe(
    "http://localhost/auth/callback",
  );
  expect(lastSignup).not.toHaveProperty("confirmPassword");
  signupSession = true;
  const immediate = await signup.POST(
    request("/api/auth/signup", "POST", signupData),
  );
  expect((await immediate.json()).confirmationRequired).toBe(false);
});
test("invalid registration and role injection fail before Auth signup", async () => {
  expect(
    (
      await signup.POST(
        request("/api/auth/signup", "POST", { ...signupData, role: "admin" }),
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await signup.POST(
        request("/api/auth/signup", "POST", {
          ...signupData,
          confirmPassword: "mismatch",
        }),
      )
    ).status,
  ).toBe(400);
  expect(calls).toBe(0);
});
test("provider errors and rate limits remain errors without a customer session", async () => {
  for (const [error, expected] of [
    [{ status: 400, code: "invalid_credentials" }, 400],
    [{ status: 429 }, 429],
    [{ status: 503 }, 503],
    [{ status: 400, code: "email_not_confirmed" }, 401],
  ]) {
    authError = error;
    expect(
      (await session.POST(request("/api/auth/session", "POST", credentials)))
        .status,
    ).toBe(expected);
    expect(authenticated).toBe(false);
  }
});
test("confirmation exchanges a code/token then verifies customer membership with a fixed redirect", async () => {
  expect(
    (
      await callback.GET(
        new Request(
          "http://localhost/auth/callback?code=local-code&next=https://other.invalid",
        ),
      )
    ).headers.get("Location"),
  ).toBe("/profile");
  expect(
    (
      await callback.GET(
        new Request(
          "http://localhost/auth/callback?token_hash=local-token&type=email",
        ),
      )
    ).headers.get("Location"),
  ).toBe("/profile");
  profile = null;
  expect(
    (
      await callback.GET(
        new Request("http://localhost/auth/callback?code=local-code"),
      )
    ).headers.get("Location"),
  ).toBe("/login?error=account");
  expect(authenticated).toBe(false);
  expect(
    (
      await callback.GET(new Request("http://localhost/auth/callback"))
    ).headers.get("Location"),
  ).toBe("/login?error=confirmation");
});
