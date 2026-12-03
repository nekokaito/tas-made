import { checkAuthError } from "@/lib/auth/customer";
import { verifyCustomerEmailOtp } from "@/lib/auth/email-otp";
import { AuthError, authEndpoint, readJson, sameOrigin } from "@/lib/auth/http";
import { customerOtpEmailInput, customerOtpInput } from "@/lib/auth/schemas";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const input = customerOtpEmailInput.parse(await readJson(request));
    const supabase = await createClient();
    const { error } = await supabase.auth.resend({ ...input, type: "signup" });
    checkAuthError(error);
    return { sent: true };
  });
}

export async function PUT(request: Request) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const input = customerOtpInput.parse(await readJson(request));
    await verifyCustomerEmailOtp(await createClient(), input, "email");
    return { verified: true };
  });
}
