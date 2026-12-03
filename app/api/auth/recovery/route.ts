import {
  checkAuthError,
  requireCustomer,
  signOutCustomer,
} from "@/lib/auth/customer";
import { verifyCustomerEmailOtp } from "@/lib/auth/email-otp";
import { AuthError, authEndpoint, readJson, sameOrigin } from "@/lib/auth/http";
import {
  customerOtpEmailInput,
  customerOtpInput,
  customerResetPasswordInput,
} from "@/lib/auth/schemas";
import { SESSION_MAX_AGE_SECONDS } from "@/lib/auth/session-policy";
import { RECOVERY_SESSION_MAX_AGE_SECONDS } from "@/lib/auth/session-scope";
import { CmsError } from "@/lib/cms/errors";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const { email } = customerOtpEmailInput.parse(await readJson(request));
    // Token-only emails need no PKCE cookie. Suppress cookie differences on send errors.
    const supabase = await createClient("recovery", { persistCookies: false });
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    // Per-account rate limits and mail failures must not disclose account existence.
    if (error && (error.status === 0 || (error.status ?? 0) >= 500))
      console.error("Recovery email request failed", {
        status: error.status,
        code: error.code,
      });
    return { accepted: true };
  });
}

export async function PUT(request: Request) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const input = customerOtpInput.parse(await readJson(request));
    await verifyCustomerEmailOtp(
      await createClient("recovery"),
      input,
      "recovery",
    );
    return { verified: true };
  });
}

export async function PATCH(request: Request) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const { email, password } = customerResetPasswordInput.parse(
      await readJson(request),
    );
    const supabase = await createClient("recovery");
    const expired = new AuthError(
      401,
      "Your recovery session expired. Request a new code.",
      "recovery_expired",
    );
    const { customer, expiresAt } = await requireCustomer(supabase).catch(
      (error: unknown) => {
        if (error instanceof CmsError && error.status === 401) throw expired;
        throw error;
      },
    );
    if (customer.email.toLowerCase() !== email) throw expired;
    const recoveryExpiresAt =
      expiresAt -
      (SESSION_MAX_AGE_SECONDS - RECOVERY_SESSION_MAX_AGE_SECONDS) * 1000;
    if (recoveryExpiresAt <= Date.now()) {
      await signOutCustomer(supabase);
      throw expired;
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (error?.code === "same_password")
      throw new AuthError(
        400,
        "Choose a password different from your current password.",
      );
    if (error?.code === "weak_password")
      throw new AuthError(400, "Choose a stronger password.");
    checkAuthError(error);
    try {
      await signOutCustomer(supabase);
      return { signOutRequired: false };
    } catch {
      return { signOutRequired: true };
    }
  });
}

export async function DELETE(request: Request) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    await signOutCustomer(await createClient("recovery"));
    return { signedOut: true };
  });
}
