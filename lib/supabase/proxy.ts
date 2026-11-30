import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig } from "./config";
import type { Database } from "@/types/database";
import { sessionExpiresAt } from "@/lib/auth/session-policy";
import { sessionCookieOptions, sessionScope } from "@/lib/auth/session-scope";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, publishableKey } = getSupabaseConfig();

  const supabase = createServerClient<Database>(url, publishableKey, {
    cookieOptions: sessionCookieOptions(
      url,
      sessionScope(request.nextUrl.pathname),
    ),
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request, headers: response.headers });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
        Object.entries(headers).forEach(([name, value]) => {
          response.headers.set(name, value);
        });
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  if (data) {
    const expiresAt = sessionExpiresAt(data.claims);
    if (!expiresAt || expiresAt <= Date.now()) {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error)
        console.error("Expired session cleanup failed", { code: error.code });
    }
  }

  return response;
}
