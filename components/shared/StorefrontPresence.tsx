"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import { productCodeFromSlug } from "@/lib/product-url";
import { getSupabaseConfig } from "@/lib/supabase/config";
import type { Database } from "@/types/database";

const storageKey = "tas-made-storefront-session";
const heartbeatInterval = 20_000;
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const pagePathPattern = /^\/([a-z\d_-]+(\/[a-z\d_-]+)*)?$/i;
const internalPathPattern = /^\/(cms|api|auth|_next|_not-found)(\/|$)/i;
let fallbackId: string | undefined;
let analyticsClient: ReturnType<typeof createClient<Database>> | undefined;

function storefrontAnalyticsClient() {
  if (!analyticsClient) {
    const { url, publishableKey } = getSupabaseConfig();
    // Analytics is anonymous, including when a shopper is signed in.
    analyticsClient = createClient<Database>(url, publishableKey, {
      accessToken: async () => null,
    });
  }
  return analyticsClient;
}

function browserSessionId() {
  fallbackId ??= crypto.randomUUID();
  try {
    const storedId = window.localStorage.getItem(storageKey);
    if (storedId && uuidPattern.test(storedId)) return storedId;
    window.localStorage.setItem(storageKey, fallbackId);
  } catch {
    // Storage can be disabled. Keep one ID for this tab in that case.
  }
  return fallbackId;
}

interface StorefrontPresenceProps {
  pathname: string;
}

export default function StorefrontPresence({
  pathname,
}: StorefrontPresenceProps) {
  const recordedPath = useRef<string | undefined>(undefined);

  useEffect(() => {
    const normalizedPath =
      pathname === "/" ? pathname : pathname.replace(/\/$/, "");
    const productCode = productCodeFromSlug(normalizedPath.slice(1));
    const pagePath = productCode
      ? `/product/${productCode.toLowerCase()}`
      : normalizedPath;
    if (
      pagePath.length > 240 ||
      !pagePathPattern.test(pagePath) ||
      internalPathPattern.test(pagePath)
    ) {
      recordedPath.current = undefined;
      return;
    }

    async function reportView() {
      recordedPath.current = pathname;
      try {
        const { error } = await storefrontAnalyticsClient()
          .rpc("record_storefront_page_view", {
            p_browser_id: browserSessionId(),
            p_view_id: crypto.randomUUID(),
            p_page_path: pagePath,
          })
          .abortSignal(AbortSignal.timeout(8_000));
        if (error) throw error;
      } catch {
        console.warn("Could not record a storefront page view.");
      }
    }

    if (recordedPath.current !== pathname) void reportView();
    function reportRestoredPage(event: PageTransitionEvent) {
      if (event.persisted) void reportView();
    }
    window.addEventListener("pageshow", reportRestoredPage);
    return () => window.removeEventListener("pageshow", reportRestoredPage);
  }, [pathname]);

  useEffect(() => {
    const client = storefrontAnalyticsClient();
    const controller = new AbortController();
    let timer: number | undefined;
    let inFlight = false;
    let lastSent = -Infinity;
    let reportedFailure = false;

    async function heartbeat() {
      if (inFlight || performance.now() - lastSent < 10_000) return;
      inFlight = true;
      lastSent = performance.now();
      try {
        const { error } = await client
          .rpc("record_storefront_presence", {
            p_session_id: browserSessionId(),
          })
          .abortSignal(
            AbortSignal.any([controller.signal, AbortSignal.timeout(8_000)]),
          );
        if (error) throw error;
        reportedFailure = false;
      } catch {
        if (!controller.signal.aborted && !reportedFailure) {
          console.warn("Could not report storefront presence.");
          reportedFailure = true;
        }
      } finally {
        inFlight = false;
      }
    }

    function syncVisibility() {
      window.clearInterval(timer);
      if (document.visibilityState === "visible") {
        void heartbeat();
        timer = window.setInterval(heartbeat, heartbeatInterval);
      }
    }

    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, []);

  return null;
}
