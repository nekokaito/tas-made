"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseConfig } from "./config";
import type { Database } from "@/types/database";
import {
  sessionCookieOptions,
  type SessionScope,
} from "@/lib/auth/session-scope";

const clients: Partial<
  Record<SessionScope, ReturnType<typeof createBrowserClient<Database>>>
> = {};

export function createClient(scope: SessionScope = "customer") {
  if (typeof window !== "undefined" && clients[scope]) return clients[scope];
  const { url, publishableKey } = getSupabaseConfig();
  // The SDK's shared browser singleton ignores differing cookie names.
  const client = createBrowserClient<Database>(url, publishableKey, {
    isSingleton: false,
    cookieOptions: sessionCookieOptions(url, scope),
  });
  if (typeof window !== "undefined") clients[scope] = client;
  return client;
}
