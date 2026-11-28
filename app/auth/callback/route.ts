import { createClient } from "@/lib/supabase/server";
import { requireCustomer, signOutCustomer } from "@/lib/auth/customer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  let destination = "/login?error=confirmation";
  try {
    const params = new URL(request.url).searchParams;
    const supabase = await createClient();
    const code = params.get("code");
    const tokenHash = params.get("token_hash");
    const result = code
      ? await supabase.auth.exchangeCodeForSession(code)
      : tokenHash && params.get("type") === "email"
        ? await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: "email",
          })
        : null;
    if (result && !result.error) {
      try {
        await requireCustomer(supabase);
        destination = "/profile";
      } catch {
        await signOutCustomer(supabase);
        destination = "/login?error=account";
      }
    }
  } catch {
    // Never log callback codes or email confirmation tokens.
    destination = "/login?error=confirmation";
  }
  return new Response(null, {
    status: 303,
    headers: {
      Location: destination,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
