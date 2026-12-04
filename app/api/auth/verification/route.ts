import { verifyCustomerEmailOtp } from "@/lib/auth/email-otp";
import { AuthError, authEndpoint, readJson, sameOrigin } from "@/lib/auth/http";
import { customerOtpEmailInput, customerOtpInput } from "@/lib/auth/schemas";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  return authEndpoint(async () => {
    const origin = request.headers.get("origin");
    if (!origin || !sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const input = customerOtpEmailInput.parse(await readJson(request));
    const supabase = await createClient("customer", { persistCookies: false });
    const { error } = await supabase.auth.resend({
      ...input,
      type: "signup",
      options: { emailRedirectTo: `${origin}/auth/callback` },
    });
    if (error) {
      console.warn("Signup email resend was rejected", {
        status: error.status,
        code: error.code,
      });
      if (error.status === 429)
        throw new AuthError(
          429,
          "The email service is limiting new verification codes. Please wait before trying again.",
          error.code,
        );
      if (error.code === "email_address_not_authorized")
        throw new AuthError(
          403,
          "The email service can't send verification codes to this address.",
          error.code,
        );
      throw new AuthError(
        error.status === 0 || (error.status ?? 0) >= 500 ? 503 : 400,
        "We couldn't request another verification email. Please try again.",
        error.code,
      );
    }
    return { accepted: true };
  });
}

export async function PUT(request: Request) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const input = customerOtpInput.parse(await readJson(request));
    const { customer } = await verifyCustomerEmailOtp(
      await createClient(),
      input,
      "email",
    );
    return { verified: true, customerId: customer.id };
  });
}
