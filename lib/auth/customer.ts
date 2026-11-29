import "server-only";
import { createClient } from "@/lib/supabase/server";
import { AuthError } from "./http";
import { requireSession } from "./session";

export async function requireCustomer(
  supabase?: Awaited<ReturnType<typeof createClient>>,
) {
  const client = supabase ?? (await createClient());
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) {
    if (error && (error.status === 0 || (error.status ?? 0) >= 500))
      throw new AuthError(
        503,
        "Authentication is unavailable. Please try again.",
      );
    throw new AuthError(401, "Sign in to your customer account.");
  }
  const expiresAt = await requireSession(client, data.user.id);
  // RLS hides blocked customers and enforces admin/customer separation.
  const profile = await client
    .from("users")
    .select("id,name,email,phone,image_url,created_at")
    .eq("id", data.user.id)
    .maybeSingle();
  if (profile.error)
    throw new AuthError(
      503,
      "We couldn't load your account. Please try again.",
    );
  if (!profile.data)
    throw new AuthError(
      403,
      "This customer account is unavailable. Please contact the store if you need help.",
    );
  return { supabase: client, customer: profile.data, expiresAt };
}

export function checkAuthError(
  error: { status?: number; code?: string } | null,
) {
  if (!error) return;
  if (error.status === 429)
    throw new AuthError(
      429,
      "Too many attempts. Please wait before trying again.",
    );
  if (error.status === 0 || (error.status ?? 0) >= 500)
    throw new AuthError(
      503,
      "Authentication is unavailable. Please try again.",
    );
  if (error.code === "email_not_confirmed")
    throw new AuthError(401, "Please confirm your email before signing in.");
  throw new AuthError(
    400,
    "Unable to continue with these details. Check your email and password, then try again.",
  );
}

export async function signOutCustomer(
  supabase: Awaited<ReturnType<typeof createClient>>,
) {
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) throw new AuthError(503, "Could not sign out. Please try again.");
}
