import "server-only";
import { ZodError } from "zod";
import { CmsError } from "./errors";

export async function endpoint(run: () => Promise<unknown>) {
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
            : "The CMS is unavailable. Check server configuration and retry.";
    if (status === 500)
      console.error("CMS request failed", {
        type: error instanceof Error ? error.name : "UnknownError",
      });
    return Response.json({ error: message }, { status, headers });
  }
}

export async function readJson(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new CmsError(400, "Request data is required.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 32768) {
      await reader.cancel();
      throw new CmsError(413, "Request data is too large.");
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
