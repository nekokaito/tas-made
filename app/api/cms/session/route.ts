import { createClient } from "@/lib/supabase/server";
import { requireAdmin, sameOrigin } from "@/lib/cms/auth";
import { CmsError } from "@/lib/cms/errors";
import { loginInput } from "@/lib/cms/schemas";
import { endpoint, readJson } from "@/lib/cms/http";

export const dynamic = "force-dynamic";

export async function GET() {
  return endpoint(async () => {
    const { admin, expiresAt } = await requireAdmin();
    return { admin, expiresAt };
  });
}

export async function POST(request: Request) {
  return endpoint(async () => {
    if (!sameOrigin(request))
      throw new CmsError(403, "Invalid request origin.");
    const input = loginInput.parse(await readJson(request));
    const supabase = await createClient("cms");
    const { error } = await supabase.auth.signInWithPassword(input);
    if (
      error &&
      (error.status === 0 || (error.status && error.status >= 500))
    ) {
      throw new CmsError(503, "Authentication is unavailable. Please retry.");
    }
    if (error)
      throw new CmsError(
        error.status === 429 ? 429 : 401,
        error.status === 429
          ? "Too many attempts. Please try later."
          : "Unable to sign in with these credentials.",
      );
    try {
      const { admin, expiresAt } = await requireAdmin();
      return { admin, expiresAt };
    } catch (error) {
      const signOut = await supabase.auth.signOut({ scope: "local" });
      if (signOut.error)
        console.error("CMS denied-session cleanup failed", {
          code: signOut.error.code,
        });
      throw error;
    }
  });
}

export async function DELETE(request: Request) {
  return endpoint(async () => {
    if (!sameOrigin(request))
      throw new CmsError(403, "Invalid request origin.");
    const supabase = await createClient("cms");
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) throw new CmsError(503, "Could not sign out. Please retry.");
    return { authenticated: false };
  });
}
