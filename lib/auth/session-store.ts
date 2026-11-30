"use client";

import { create } from "zustand";
import type { SessionScope } from "./session-scope";

type SessionState = {
  status: "loading" | "authenticated" | "guest" | "error";
  expiresAt: number | null;
};

// UI state only. Supabase and server authorization remain authoritative.
export const useSessionStore = create<SessionState>(() => ({
  status: "loading",
  expiresAt: null,
}));

export function sessionChangeEvent(scope: SessionScope) {
  return `tasmade-session-changed:${scope}`;
}

export function notifySessionChanged(scope: SessionScope = "customer") {
  if (typeof window === "undefined") return;
  const eventName = sessionChangeEvent(scope);
  window.dispatchEvent(new Event(eventName));
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel(eventName);
    channel.postMessage("changed");
    channel.close();
  }
}
