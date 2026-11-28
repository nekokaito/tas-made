export class CmsError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function checkDatabase(error: { code: string; message: string } | null) {
  if (!error) return;
  const messages: Record<string, [number, string]> = {
    "23505": [
      409,
      "This name, slug, account, or verified transaction already exists.",
    ],
    "23503": [
      409,
      "This record is still referenced, or the selected category no longer exists.",
    ],
    "23514": [
      400,
      "The change violates a data rule. Check the amount, reason, and current status.",
    ],
    "23502": [400, "A required value is missing."],
    "22003": [400, "An amount is outside the supported range."],
    "40001": [409, "This record changed. Reload before trying again."],
    P0002: [404, "Record not found."],
    "42501": [403, "Admin access is required for this operation."],
    "28000": [401, "Your session expired. Sign in again."],
    "42P01": [
      503,
      "The CMS database is not installed. Apply the reviewed CMS migrations.",
    ],
    PGRST202: [
      503,
      "CMS database functions are unavailable. Apply the reviewed CMS migrations.",
    ],
    PGRST205: [
      503,
      "CMS tables are unavailable. Apply the reviewed CMS migrations.",
    ],
  };
  const known = messages[error.code];
  if (known) throw new CmsError(...known);
  console.error("CMS database operation failed", { code: error.code });
  throw new CmsError(
    500,
    "Could not complete the database operation. Please retry.",
  );
}
