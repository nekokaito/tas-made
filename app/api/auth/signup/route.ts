import { createClient } from "@/lib/supabase/server";
import { checkAuthError, signOutCustomer } from "@/lib/auth/customer";
import { AuthError, authEndpoint, readJson, sameOrigin } from "@/lib/auth/http";
import { customerSignupInput } from "@/lib/auth/schemas";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const input = customerSignupInput.parse(await readJson(request));
    const supabase = await createClient("customer", { persistCookies: false });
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
    if (result.error?.code === "user_already_exists")
      return { confirmationRequired: true };
    checkAuthError(result.error);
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
