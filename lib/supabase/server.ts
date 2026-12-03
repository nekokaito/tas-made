import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseConfig } from "./config";
import type { Database } from "@/types/database";
import {
  RECOVERY_SESSION_MAX_AGE_SECONDS,
  sessionCookieOptions,
  type SessionScope,
} from "@/lib/auth/session-scope";

export async function createClient(
  scope: SessionScope | "recovery" = "customer",
  { persistCookies = true } = {},
) {
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabaseConfig();

  return createServerClient<Database>(url, publishableKey, {
    cookieOptions: sessionCookieOptions(url, scope),
    cookies: {
      getAll() {
        return persistCookies ? cookieStore.getAll() : [];
      },
      setAll(cookiesToSet) {
        if (!persistCookies) return;
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            const maxAge =
              scope === "recovery" && value
                ? RECOVERY_SESSION_MAX_AGE_SECONDS
                : options.maxAge;
            cookieStore.set(name, value, { ...options, maxAge });
          });
        } catch (error) {
          // Only the documented Server Component restriction is expected.
          // Route Handler cookie failures must propagate rather than fake login.
          if (
            !(error instanceof Error) ||
            !error.message.startsWith(
              "Cookies can only be modified in a Server Action or Route Handler.",
            )
          )
            throw error;
        }
      },
    },
  });
}
