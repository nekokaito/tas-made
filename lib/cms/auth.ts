import "server-only";
import { createClient } from "@/lib/supabase/server";
import { CmsError, checkDatabase } from "./errors";
import { requireSession, checkSessionServiceError } from "@/lib/auth/session";

export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const source = new URL(origin);
    const target = new URL(request.url);
    // Next Proxy can normalize request.url to localhost. Host retains the
    // browser-facing authority; browsers cannot override the Host header.
    const host = request.headers.get("host") || target.host;
    return (
      source.origin === origin &&
      source.host === host &&
      source.protocol === target.protocol
    );
  } catch {
    return false;
  }
}

export async function requireAdmin() {
  const supabase = await createClient("cms");
  const { data: identity, error } = await supabase.auth.getUser();
  checkSessionServiceError(error);
  if (error || !identity.user) {
    throw new CmsError(401, "Sign in with an admin account.");
  }
  const expiresAt = await requireSession(supabase, identity.user.id);
  const result = await supabase
    .from("admins")
    .select("*")
    .eq("id", identity.user.id)
    .maybeSingle();
  checkDatabase(result.error);
  if (!result.data)
    throw new CmsError(403, "This account does not have admin access.");
  return { supabase, admin: result.data, expiresAt };
}
