"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseConfig } from "./config";
import type { Database } from "@/types/database";
import { SESSION_MAX_AGE_SECONDS } from "@/lib/auth/session-policy";

export function createClient() {
  const { url, publishableKey } = getSupabaseConfig();
  return createBrowserClient<Database>(url, publishableKey, {
    cookieOptions: { maxAge: SESSION_MAX_AGE_SECONDS },
  });
}
