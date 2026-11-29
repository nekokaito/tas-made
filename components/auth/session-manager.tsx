"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { customerSessionOptions } from "@/lib/auth/use-customer-session";
import { SESSION_CHANGED, useSessionStore } from "@/lib/auth/session-store";
import { resetSessionCache } from "@/lib/auth/session-cache";

export function SessionManager() {
  const pathname = usePathname();
  const router = useRouter();
  const cache = useQueryClient();
  const cms = pathname === "/cms" || pathname.startsWith("/cms/");
  const session = useQuery({
    ...customerSessionOptions,
    queryKey: cms ? ["cms", "session"] : customerSessionOptions.queryKey,
    queryFn: cms
      ? async ({ signal }) => {
          const response = await fetch("/api/cms/session", {
            cache: "no-store",
            signal,
          });
          if (response.status === 401 || response.status === 403) return null;
          if (!response.ok)
            throw new Error("Your session is unavailable. Please retry.");
          return response.json() as Promise<{ expiresAt: number }>;
        }
      : customerSessionOptions.queryFn,
  });

  useEffect(() => {
    useSessionStore.setState({
      status: session.isPending
        ? "loading"
        : session.isError
          ? "error"
          : session.data
            ? "authenticated"
            : "guest",
      expiresAt: session.data?.expiresAt ?? null,
    });
    if (session.isSuccess && !session.data) {
      if (cms && pathname !== "/cms/login") router.replace("/cms/login");
      else if (pathname === "/profile" || pathname.startsWith("/profile/"))
        router.replace("/login");
    }
  }, [
    session.data,
    session.isPending,
    session.isError,
    session.isSuccess,
    cms,
    pathname,
    router,
  ]);

  useEffect(() => {
    const client = createClient();
    const changed = () => {
      useSessionStore.setState({ status: "loading", expiresAt: null });
      resetSessionCache(cache);
      router.refresh();
    };
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel(SESSION_CHANGED)
        : null;
    if (channel) channel.onmessage = changed;
    window.addEventListener(SESSION_CHANGED, changed);
    let identity: string | null | undefined;
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, current) => {
      // INITIAL_SESSION duplicates the query; refresh does not change identity.
      const next = current?.user.id ?? null;
      if (
        event === "SIGNED_OUT" ||
        event === "USER_UPDATED" ||
        (event === "SIGNED_IN" && identity !== next)
      )
        changed();
      identity = next;
    });
    return () => {
      channel?.close();
      subscription.unsubscribe();
      window.removeEventListener(SESSION_CHANGED, changed);
    };
  }, [cache, cms, router]);

  useEffect(() => {
    const expiresAt = session.data?.expiresAt;
    if (!expiresAt) return;
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      clearTimeout(timer);
      if (Date.now() < expiresAt) {
        timer = setTimeout(check, expiresAt - Date.now());
        return;
      }
      useSessionStore.setState({ status: "guest", expiresAt: null });
      resetSessionCache(cache);
      cache.setQueryData(
        cms ? ["cms", "session"] : ["customer", "session"],
        null,
      );
      void createClient()
        .auth.signOut({ scope: "local" })
        .then(({ error }) => {
          if (error)
            console.error("Session expiry logout failed", { code: error.code });
        });
    };
    check();
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [session.data?.expiresAt, cache, cms]);
  return null;
}
