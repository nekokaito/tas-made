import "server-only";
import { ZodError } from "zod";
import { CmsError } from "@/lib/cms/errors";

// Reuse the existing bounded JSON reader and request-origin checks.
export { readJson } from "@/lib/cms/http";
export { sameOrigin } from "@/lib/cms/auth";
export { CmsError as AuthError } from "@/lib/cms/errors";

export async function authEndpoint(run: () => Promise<unknown>) {
  const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  try {
    return Response.json(await run(), { headers });
  } catch (error) {
    const status =
      error instanceof CmsError
        ? error.status
        : error instanceof ZodError || error instanceof SyntaxError
          ? 400
          : 500;
    const message =
      error instanceof CmsError
        ? error.message
        : error instanceof ZodError
          ? error.issues[0].message
          : status === 400
            ? "Invalid request data."
            : "Account services are unavailable. Please try again.";
    if (status === 500)
      console.error("Customer auth request failed", {
        type: error instanceof Error ? error.name : "UnknownError",
      });
    return Response.json({ error: message }, { status, headers });
  }
}
