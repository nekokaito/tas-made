import { afterEach, expect, mock, spyOn, test } from "bun:test";
import { createServerClient } from "@supabase/ssr";
import { NextRequest } from "next/server";
import { SESSION_MAX_AGE_SECONDS } from "../lib/auth/session-policy";
import { sessionCookieOptions } from "../lib/auth/session-scope";

mock.module("server-only", () => ({}));
const url = "http://127.0.0.1:54329";
const key = "sb_publishable_local_test_only";
mock.module("../lib/supabase/config", () => ({
  getSupabaseConfig: () => ({ url, publishableKey: key }),
}));
const { updateSession } = await import("../lib/supabase/proxy");
const { requireSession } = await import("../lib/auth/session");
let fetchSpy;
afterEach(() => fetchSpy?.mockRestore());

for (const scope of ["customer", "cms"]) {
  test(`${scope}: access-token refresh preserves its seven-day login and the other portal cookie`, async () => {
    const id = "00000000-0000-4000-8000-000000000001";
    const now = Math.floor(Date.now() / 1000);
    const authenticatedAt = now - 86400;
    const user = {
      id,
      aud: "authenticated",
      role: "authenticated",
      email: "session@example.invalid",
      app_metadata: {},
      user_metadata: {},
      created_at: new Date().toISOString(),
    };
    const jwt = (expiresAt) =>
      [
        Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
          "base64url",
        ),
        Buffer.from(
          JSON.stringify({
            sub: id,
            aud: "authenticated",
            role: "authenticated",
            iat: now,
            exp: expiresAt,
            amr: [{ method: "password", timestamp: authenticatedAt }],
          }),
        ).toString("base64url"),
        Buffer.from("local-test-signature").toString("base64url"),
      ].join(".");
    let refreshes = 0;
    fetchSpy = spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const target = new URL(typeof input === "string" ? input : input.url);
      expect(target.origin).toBe(url);
      if (target.pathname === "/auth/v1/user") return Response.json(user);
      if (target.pathname === "/auth/v1/token") {
        const refresh =
          target.searchParams.get("grant_type") === "refresh_token";
        if (refresh) refreshes++;
        return Response.json({
          user,
          access_token: jwt(now + 3600),
          refresh_token: refresh
            ? "rotated-local-refresh"
            : "original-local-refresh",
          expires_in: 3600,
          token_type: "bearer",
        });
      }
      throw new Error(`Unexpected local auth request: ${target.pathname}`);
    });
    const jar = new Map();
    const cookies = {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (updates) =>
        updates.forEach(({ name, value }) =>
          value ? jar.set(name, value) : jar.delete(name),
        ),
    };
    const cookieOptions = sessionCookieOptions(url, scope);
    const client = createServerClient(url, key, { cookies, cookieOptions });
    const signedIn = await client.auth.signInWithPassword({
      email: user.email,
      password: "local-test-only",
    });
    expect(signedIn.error).toBeNull();
    const name = cookieOptions.name;
    const stored = JSON.parse(
      Buffer.from(jar.get(name).slice(7), "base64url").toString(),
    );
    stored.access_token = jwt(now - 120);
    stored.expires_at = now - 120;
    jar.set(
      name,
      `base64-${Buffer.from(JSON.stringify(stored)).toString("base64url")}`,
    );
    const otherCookie = sessionCookieOptions(
      url,
      scope === "cms" ? "customer" : "cms",
    ).name;
    jar.set(otherCookie, "untouched-other-portal-cookie");
    const request = new NextRequest(
      `http://localhost/api/${scope === "cms" ? "cms" : "auth"}/session`,
      {
        headers: {
          Cookie: [...jar]
            .map(([name, value]) => `${name}=${value}`)
            .join("; "),
        },
      },
    );
    const response = await updateSession(request);
    expect(refreshes).toBe(1);
    expect(
      response.cookies
        .getAll()
        .some((cookie) => cookie.value && cookie.maxAge !== 0),
    ).toBe(true);
    response.cookies
      .getAll()
      .forEach(({ name, value }) =>
        value ? jar.set(name, value) : jar.delete(name),
      );
    expect(jar.get(otherCookie)).toBe("untouched-other-portal-cookie");
    expect(response.cookies.get(otherCookie)).toBeUndefined();
    const refreshedClient = createServerClient(url, key, {
      cookies,
      cookieOptions,
    });
    expect(await requireSession(refreshedClient, id)).toBe(
      (authenticatedAt + SESSION_MAX_AGE_SECONDS) * 1000,
    );
    expect(refreshes).toBe(1);
  });
}
