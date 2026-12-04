import { createClient } from "@/lib/supabase/server";
import { checkAuthError, signOutCustomer } from "@/lib/auth/customer";
import { AuthError, authEndpoint, readJson, sameOrigin } from "@/lib/auth/http";
import { customerSignupInput } from "@/lib/auth/schemas";

export const dynamic = "force-dynamic";

function duplicateEmail() {
  return new AuthError(
    409,
    "An account already uses this email. You can sign in or reset your password.",
    "customer_email_exists",
  );
}

export async function POST(request: Request) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const input = customerSignupInput.parse(await readJson(request));
    const supabase = await createClient("customer", { persistCookies: false });
    const existing = await supabase.rpc("customer_signup_email_exists", {
      p_email: input.email,
    });
    if (existing.error)
      throw new AuthError(
        503,
        "Sign-up is temporarily unavailable. Please try again.",
      );
    if (existing.data) throw duplicateEmail();

    const result = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        emailRedirectTo: `${request.headers.get("origin")}/auth/callback`,
        // This marker can provision only a customer, never an admin.
        data: {
          customer_signup: true,
          name: input.name,
          phone: input.phone,
        },
      },
    });
    if (
      result.error?.code === "user_already_exists" ||
      result.error?.code === "email_exists"
    )
      throw duplicateEmail();
    checkAuthError(result.error);
    if (result.data.user?.identities?.length === 0) throw duplicateEmail();
    if (result.data.session) {
      await signOutCustomer(supabase);
      throw new AuthError(
        503,
        "Email verification is unavailable. Please contact the store for help.",
      );
    }
    return { confirmationRequired: true };
  });
}
