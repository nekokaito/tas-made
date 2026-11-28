import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseConfig } from "./config";
import type { Database } from "@/types/database";

export async function createClient() {
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabaseConfig();

  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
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
