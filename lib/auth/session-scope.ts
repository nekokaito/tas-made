import { SESSION_MAX_AGE_SECONDS } from "./session-policy";

export type SessionScope = "customer" | "cms";
export const RECOVERY_SESSION_MAX_AGE_SECONDS = 300;

export function sessionScope(pathname: string): SessionScope {
  return pathname === "/cms" ||
    pathname.startsWith("/cms/") ||
    pathname === "/api/cms" ||
    pathname.startsWith("/api/cms/")
    ? "cms"
    : "customer";
}

export function sessionCookieOptions(
  url: string,
  scope: SessionScope | "recovery",
) {
  const project = new URL(url).hostname.split(".")[0];
  if (scope === "recovery") {
    return {
      name: `sb-${project}-recovery-auth-token`,
      path: "/api/auth/recovery",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
    };
  }
  return {
    name:
      scope === "cms"
        ? `sb-${project}-cms-auth-token`
        : `sb-${project}-auth-token`,
    maxAge: SESSION_MAX_AGE_SECONDS,
    path: "/",
  };
}
