import { beforeEach, expect, mock, test } from "bun:test";
import {
  OTP_RESEND_COOLDOWN_MS,
  otpResendSeconds,
} from "../lib/auth/otp-cooldown";
import { sessionCookieOptions } from "../lib/auth/session-scope";
mock.module("server-only", () => ({}));
const customer = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Billu",
  email: "billu@example.com",
  phone: null,
  image_url: null,
  created_at: "2026-11-28T00:00:00Z",
};
let notificationEmailEnabled = true;
let authenticated,
  lookupError,
  profile,
  authError,
  signupSession,
  signupIdentities,
  existingSignupEmail,
  restoredSignupProfile,
  verifiedSession,
  lastSignup,
  lastOAuth,
  lastVerification,
  lastResend,
  lastRecoveryRequest,
  lastPasswordUpdate,
  recoveryAuthenticated,
  recoveryAge,
  recoverySignOutError,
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
      return {
        data: {
          session: signupSession ? {} : null,
          user: { identities: signupIdentities },
        },
        error: authError,
      };
    },
    signInWithOAuth: async (input) => {
      lastOAuth = input;
      return {
        data: { url: authError ? null : "https://supabase.invalid/authorize" },
        error: authError,
      };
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
    verifyOtp: async (input) => {
      lastVerification = input;
      if (!authError && verifiedSession) authenticated = true;
      return { data: { session: authenticated ? {} : null }, error: authError };
    },
    resend: async (input) => {
      lastResend = input;
      return { error: authError };
    },
  },
  rpc: async (name, input) => {
    if (name === "customer_save_notification_email") {
      notificationEmailEnabled = input.p_enabled;
      return { data: notificationEmailEnabled, error: null };
    }
    if (name === "customer_signup_email_exists")
      return { data: input.p_email === existingSignupEmail, error: null };
    expect(name).toBe("customer_restore_signup_profile");
    if (restoredSignupProfile) profile = customer;
    return { data: restoredSignupProfile, error: null };
  },
  from: (table) => {
    expect(table).toBe("users");
    return {
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: profile, error: null }),
          single: async () => ({
            data: { notification_email_enabled: notificationEmailEnabled },
            error: null,
          }),
        }),
      }),
    };
  },
};
const recoveryClient = {
  ...client,
  auth: {
    ...client.auth,
    getUser: async () => ({
      data: { user: recoveryAuthenticated ? { id: customer.id } : null },
      error: lookupError,
    }),
    getClaims: async () => ({
      data: {
        claims: {
          sub: customer.id,
          amr: [{ timestamp: Math.floor(Date.now() / 1000) - recoveryAge }],
        },
      },
      error: null,
    }),
    resetPasswordForEmail: async (email) => {
      lastRecoveryRequest = email;
      return { error: authError };
    },
    verifyOtp: async (input) => {
      lastVerification = input;
      if (!authError && verifiedSession) recoveryAuthenticated = true;
      return {
        data: { session: recoveryAuthenticated ? {} : null },
        error: authError,
      };
    },
    updateUser: async (input) => {
      lastPasswordUpdate = input;
      return { error: authError };
    },
    signOut: async (options) => {
      expect(options).toEqual({ scope: "local" });
      if (!recoverySignOutError) recoveryAuthenticated = false;
      return { error: recoverySignOutError };
    },
  },
};
mock.module("../lib/supabase/server", () => ({
  createClient: async (scope) =>
    scope === "recovery" ? recoveryClient : client,
}));
const session = await import("../app/api/auth/session/route");
const cmsSession = await import("../app/api/cms/session/route");
const signup = await import("../app/api/auth/signup/route");
const google = await import("../app/api/auth/google/route");
const notificationEmail =
  await import("../app/api/auth/notification-email/route");
const verification = await import("../app/api/auth/verification/route");
const recovery = await import("../app/api/auth/recovery/route");
const callback = await import("../app/auth/callback/route");
const credentials = { email: customer.email, password: "my-cozy-password" };
const signupData = {
  ...credentials,
  name: "Billu",
  phone: "01700000000",
  confirmPassword: credentials.password,
};
const otp = { email: customer.email, token: "012345" };
const replacement = {
  email: customer.email,
  password: "new-cozy-password",
  confirmPassword: "new-cozy-password",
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
  signupIdentities = [{ provider: "email" }];
  existingSignupEmail = null;
  restoredSignupProfile = false;
  verifiedSession = true;
  lastSignup = null;
  lastOAuth = null;
  lastVerification = null;
  lastResend = null;
  lastRecoveryRequest = null;
  lastPasswordUpdate = null;
  recoveryAuthenticated = false;
  recoveryAge = 0;
  recoverySignOutError = null;
  signouts = 0;
  calls = 0;
});

test("Google sign-in validates the request and returns customers to checkout or their auth form", async () => {
  const endpoint = "/api/auth/google";
  const input = { mode: "login", checkout: true, order: customer.id };
  expect(
    (
      await google.POST(
        request(endpoint, "POST", input, "https://other.invalid"),
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await google.POST(
        request(endpoint, "POST", { ...input, order: "//other.invalid" }),
      )
    ).status,
  ).toBe(400);
  expect(lastOAuth).toBe(null);

  const response = await google.POST(request(endpoint, "POST", input));
  expect(await response.json()).toEqual({
    url: "https://supabase.invalid/authorize",
  });
  expect(lastOAuth).toEqual({
    provider: "google",
    options: {
      redirectTo: `http://localhost/auth/callback?flow=google&next=checkout&order=${customer.id}`,
      skipBrowserRedirect: true,
    },
  });
  const returned = await callback.GET(
    new Request(lastOAuth.options.redirectTo + "&code=local-code"),
  );
  expect(returned.headers.get("Location")).toBe(
    `/checkout?order=${customer.id}`,
  );
  await google.POST(
    request(endpoint, "POST", { ...input, checkout: false, orders: true }),
  );
  expect(lastOAuth.options.redirectTo).toContain(
    `next=orders&order=${customer.id}`,
  );
  const orderReturn = await callback.GET(
    new Request(lastOAuth.options.redirectTo + "&code=local-code"),
  );
  expect(orderReturn.headers.get("Location")).toBe(
    `/orders?order=${customer.id}`,
  );

  authError = { status: 400 };
  expect(
    (
      await google.POST(
        request(endpoint, "POST", { mode: "signup", checkout: false }),
      )
    ).status,
  ).toBe(503);
  expect(lastOAuth.options.redirectTo).toBe(
    "http://localhost/auth/callback?flow=google&mode=signup",
  );
  const canceled = await callback.GET(
    new Request(lastOAuth.options.redirectTo + "&error=access_denied"),
  );
  expect(canceled.headers.get("Location")).toBe("/signup?error=google");

  authError = null;
  profile = null;
  const denied = await callback.GET(
    new Request(lastOAuth.options.redirectTo + "&code=local-code"),
  );
  expect(denied.headers.get("Location")).toBe("/signup?error=account");
  expect(signouts).toBe(1);
});

test("only the signed-in customer can read and change their notification email setting", async () => {
  const endpoint = "/api/auth/notification-email";
  const input = { customerId: customer.id, enabled: false };
  notificationEmailEnabled = true;
  expect((await notificationEmail.GET()).status).toBe(401);
  authenticated = true;
  expect(await (await notificationEmail.GET()).json()).toEqual({
    enabled: true,
  });
  expect(
    (
      await notificationEmail.PATCH(
        request(endpoint, "PATCH", input, "https://other.invalid"),
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await notificationEmail.PATCH(
        request(endpoint, "PATCH", {
          ...input,
          customerId: "00000000-0000-4000-8000-000000000005",
        }),
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await notificationEmail.PATCH(
        request(endpoint, "PATCH", { ...input, enabled: "off" }),
      )
    ).status,
  ).toBe(400);
  expect(
    await (
      await notificationEmail.PATCH(request(endpoint, "PATCH", input))
    ).json(),
  ).toEqual({ enabled: false });
  expect(await (await notificationEmail.GET()).json()).toEqual({
    enabled: false,
  });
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
  expect((await session.GET()).status).toBe(401);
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
  expect(immediate.status).toBe(503);
  expect(authenticated).toBe(false);
  expect(signouts).toBe(1);
});

test("existing customer emails and provider duplicates stop signup before the OTP screen", async () => {
  const register = () =>
    signup.POST(
      request("/api/auth/signup", "POST", {
        ...signupData,
        email: signupData.email.toUpperCase(),
      }),
    );
  existingSignupEmail = signupData.email;
  const existing = await register();
  expect(existing.status).toBe(409);
  expect((await existing.json()).code).toBe("customer_email_exists");
  expect(lastSignup).toBe(null);

  existingSignupEmail = null;
  signupIdentities = [];
  expect((await register()).status).toBe(409);
  signupIdentities = [{ provider: "email" }];
  authError = { status: 400, code: "user_already_exists" };
  expect((await register()).status).toBe(409);
});

test("verified signup and password sign-in recover an incomplete customer registration", async () => {
  restoredSignupProfile = true;
  profile = null;
  const verified = await verification.PUT(
    request("/api/auth/verification", "PUT", otp),
  );
  expect(verified.status).toBe(200);
  expect((await verified.json()).customerId).toBe(customer.id);

  profile = null;
  expect(
    (await session.POST(request("/api/auth/session", "POST", credentials)))
      .status,
  ).toBe(200);
  expect(signouts).toBe(0);
});

test("unverified login can hand off to signup OTP and verification creates the customer session", async () => {
  authError = { status: 400, code: "email_not_confirmed" };
  const login = await session.POST(
    request("/api/auth/session", "POST", credentials),
  );
  expect((await login.json()).code).toBe("email_not_confirmed");
  expect((await session.GET()).status).toBe(401);
  authError = null;
  const verified = await verification.PUT(
    request("/api/auth/verification", "PUT", otp),
  );
  expect(verified.status).toBe(200);
  expect(await verified.json()).toEqual({
    verified: true,
    customerId: customer.id,
  });
  expect(lastVerification).toEqual({ ...otp, type: "email" });
  expect((await session.GET()).status).toBe(200);
});

test("signup resend uses the signup type and surfaces the provider cooldown", async () => {
  const send = () =>
    verification.POST(
      request("/api/auth/verification", "POST", { email: customer.email }),
    );
  const accepted = await send();
  expect(accepted.status).toBe(200);
  expect(await accepted.json()).toEqual({ accepted: true });
  expect(lastResend).toEqual({
    email: customer.email,
    type: "signup",
    options: { emailRedirectTo: "http://localhost/auth/callback" },
  });
  authError = { status: 429, code: "over_email_send_rate_limit" };
  const limited = await send();
  expect(limited.status).toBe(429);
  expect(await limited.json()).toEqual({
    code: "over_email_send_rate_limit",
    error:
      "The email service is limiting new verification codes. Please wait before trying again.",
  });
  authError = { status: 400, code: "email_address_not_authorized" };
  expect((await send()).status).toBe(403);
  const start = 100_000;
  const deadline = start + OTP_RESEND_COOLDOWN_MS;
  expect(otpResendSeconds(deadline, start)).toBe(60);
  expect(otpResendSeconds(deadline, deadline - 1)).toBe(1);
  expect(otpResendSeconds(deadline, deadline)).toBe(0);
  expect(otpResendSeconds(deadline, deadline + 5_000)).toBe(0);
});

test("both OTP routes reject invalid input, incorrect, expired and used codes, and missing sessions", async () => {
  for (const [handler, path] of [
    [verification, "/api/auth/verification"],
    [recovery, "/api/auth/recovery"],
  ]) {
    lastVerification = null;
    expect(
      (await handler.PUT(request(path, "PUT", { ...otp, token: "abc123" })))
        .status,
    ).toBe(400);
    expect(lastVerification).toBeNull();
    for (const code of [
      "invalid_credentials",
      "otp_expired",
      "access_denied",
    ]) {
      authError = { status: 403, code };
      const result = await handler.PUT(request(path, "PUT", otp));
      expect(result.status).toBe(400);
      expect((await result.json()).error).toMatch(/code/i);
      expect(authenticated || recoveryAuthenticated).toBe(false);
    }
    authError = null;
    verifiedSession = false;
    expect((await handler.PUT(request(path, "PUT", otp))).status).toBe(503);
  }
});

test("recovery send presents identical responses for unknown accounts and provider rate limits", async () => {
  const send = () =>
    recovery.POST(
      request("/api/auth/recovery", "POST", { email: " BILLU@example.com " }),
    );
  for (const error of [
    null,
    { status: 400, code: "user_not_found" },
    { status: 429 },
  ]) {
    authError = error;
    const response = await send();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ accepted: true });
  }
  expect(lastRecoveryRequest).toBe(customer.email);
  expect(authenticated || recoveryAuthenticated).toBe(false);
});

test("recovery checks its isolated customer session, updates the password, and signs out", async () => {
  const verify = () => recovery.PUT(request("/api/auth/recovery", "PUT", otp));
  const update = (body = replacement) =>
    recovery.PATCH(request("/api/auth/recovery", "PATCH", body));
  authenticated = true;
  expect((await update()).status).toBe(401);
  expect(lastPasswordUpdate).toBeNull();
  expect((await verify()).status).toBe(200);
  expect(lastVerification).toEqual({ ...otp, type: "recovery" });
  expect(
    (await update({ ...replacement, email: "different@example.invalid" }))
      .status,
  ).toBe(401);
  expect(lastPasswordUpdate).toBeNull();
  expect(
    (await update({ ...replacement, confirmPassword: "mismatch" })).status,
  ).toBe(400);
  authError = { status: 400, code: "same_password" };
  expect((await update()).status).toBe(400);
  expect(recoveryAuthenticated).toBe(true);
  authError = null;
  expect(await (await update()).json()).toEqual({ signOutRequired: false });
  expect(lastPasswordUpdate).toEqual({ password: replacement.password });
  expect(recoveryAuthenticated).toBe(false);
  expect((await session.GET()).status).toBe(200);
  expect((await update()).status).toBe(401);
  expect(
    sessionCookieOptions("https://local.example", "recovery"),
  ).toMatchObject({
    name: "sb-local-recovery-auth-token",
    httpOnly: true,
    path: "/api/auth/recovery",
  });
});

test("expired recovery cannot update passwords and sign-out errors can be retried", async () => {
  const update = () =>
    recovery.PATCH(request("/api/auth/recovery", "PATCH", replacement));
  recoveryAuthenticated = true;
  recoveryAge = 301;
  const expired = await update();
  expect(expired.status).toBe(401);
  expect((await expired.json()).code).toBe("recovery_expired");
  expect(lastPasswordUpdate).toBeNull();
  expect(recoveryAuthenticated).toBe(false);
  recoveryAuthenticated = true;
  recoveryAge = 0;
  recoverySignOutError = { status: 503 };
  expect(await (await update()).json()).toEqual({ signOutRequired: true });
  recoverySignOutError = null;
  expect(
    (await recovery.DELETE(request("/api/auth/recovery", "DELETE"))).status,
  ).toBe(200);
  expect(recoveryAuthenticated).toBe(false);
});

test("OTP verification rejects unavailable customer profiles and OTP actions reject foreign origins", async () => {
  profile = null;
  for (const [handler, path] of [
    [verification, "/api/auth/verification"],
    [recovery, "/api/auth/recovery"],
  ]) {
    const destination = "https://other.invalid";
    expect(
      (
        await handler.POST(
          request(path, "POST", { email: customer.email }, destination),
        )
      ).status,
    ).toBe(403);
    expect(
      (await handler.PUT(request(path, "PUT", otp, destination))).status,
    ).toBe(403);
    expect((await handler.PUT(request(path, "PUT", otp))).status).toBe(403);
    expect(authenticated || recoveryAuthenticated).toBe(false);
  }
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
