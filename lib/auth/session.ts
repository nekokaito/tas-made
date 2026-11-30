import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { CmsError } from "@/lib/cms/errors";
import { sessionExpiresAt } from "./session-policy";

export function checkSessionServiceError(
  error: { status?: number; name?: string } | null,
) {
  if (!error) return;
  if (error.status === 429)
    throw new CmsError(
      429,
      "Too many session checks. Please wait before trying again.",
    );
  if (
    error.status === 0 ||
    error.status === 408 ||
    (error.status ?? 0) >= 500 ||
    error.name === "AuthRetryableFetchError"
  )
    throw new CmsError(503, "Authentication is unavailable. Please retry.");
}

export async function requireSession(
  client: Awaited<ReturnType<typeof createClient>>,
  userId: string,
) {
  const { data, error } = await client.auth.getClaims();
  checkSessionServiceError(error);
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
