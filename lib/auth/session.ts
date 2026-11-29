import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { CmsError } from "@/lib/cms/errors";
import { sessionExpiresAt } from "./session-policy";

export async function requireSession(
  client: Awaited<ReturnType<typeof createClient>>,
  userId: string,
) {
  const { data, error } = await client.auth.getClaims();
  if (error && (error.status === 0 || (error.status ?? 0) >= 500))
    throw new CmsError(503, "Authentication is unavailable. Please retry.");
  const expiresAt = data ? sessionExpiresAt(data.claims) : null;
  if (
    error ||
    data?.claims.sub !== userId ||
    !expiresAt ||
    expiresAt <= Date.now()
  )
    throw new CmsError(401, "Your session has expired. Please sign in again.");
  return expiresAt;
}
