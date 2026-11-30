import { SESSION_MAX_AGE_SECONDS } from "./session-policy";

export type SessionScope = "customer" | "cms";

export function sessionScope(pathname: string): SessionScope {
  return pathname === "/cms" ||
    pathname.startsWith("/cms/") ||
    pathname === "/api/cms" ||
    pathname.startsWith("/api/cms/")
    ? "cms"
    : "customer";
}

export function sessionCookieOptions(url: string, scope: SessionScope) {
  const project = new URL(url).hostname.split(".")[0];
  return {
    name:
      scope === "cms"
        ? `sb-${project}-cms-auth-token`
        : `sb-${project}-auth-token`,
    maxAge: SESSION_MAX_AGE_SECONDS,
    path: "/",
  };
}
