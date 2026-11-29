import { z } from "zod";

export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

const authenticationMethods = z
  .array(z.object({ timestamp: z.number().int().positive() }))
  .nonempty();

// Use the signed authentication time, never JWT iat: refresh rotates iat.
export function sessionExpiresAt(claims: { amr?: unknown }, now = Date.now()) {
  const methods = authenticationMethods.safeParse(claims.amr);
  if (!methods.success) return null;
  const startedAt =
    Math.min(...methods.data.map((method) => method.timestamp)) * 1000;
  if (startedAt > now) return null;
  return startedAt + SESSION_MAX_AGE_SECONDS * 1000;
}
