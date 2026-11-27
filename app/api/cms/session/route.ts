import { cookies } from "next/headers";
import {
  authenticated,
  configured,
  cookieName,
  equal,
  issueSession,
  sameOrigin,
  sessionSeconds,
} from "@/lib/cms/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Single-instance CMS: globally throttle failed password attempts, without trusting proxy IP headers.
const state = globalThis as typeof globalThis & {
  cmsAttempts?: { count: number; until: number };
};
export async function GET() {
  return Response.json(
    { authenticated: await authenticated(), configured: configured() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(request: Request) {
  if (!sameOrigin(request))
    return Response.json({ error: "Invalid request origin." }, { status: 403 });
  if (!configured())
    return Response.json(
      {
        error:
          "Set CMS_PASSWORD to at least 12 characters in .env.local, then restart the server.",
      },
      { status: 503 },
    );
  if (!state.cmsAttempts || state.cmsAttempts.until < Date.now())
    state.cmsAttempts = { count: 0, until: Date.now() + 60000 };
  if (state.cmsAttempts.count >= 10)
    return Response.json(
      { error: "Too many attempts. Try again in one minute." },
      { status: 429 },
    );
  state.cmsAttempts.count++;
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }
  if (
    typeof body?.password !== "string" ||
    body.password.length > 1024 ||
    !equal(body.password, process.env.CMS_PASSWORD!)
  )
    return Response.json({ error: "Incorrect password." }, { status: 401 });
  (await cookies()).set(cookieName, issueSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: sessionSeconds,
  });
  return Response.json({ authenticated: true });
}
export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  (await cookies()).delete(cookieName);
  return Response.json({ authenticated: false });
}
