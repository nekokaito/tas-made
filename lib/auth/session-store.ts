"use client";

import { create } from "zustand";

type SessionState = {
  status: "loading" | "authenticated" | "guest" | "error";
  expiresAt: number | null;
};

// UI state only. Supabase and server authorization remain authoritative.
export const useSessionStore = create<SessionState>(() => ({
  status: "loading",
  expiresAt: null,
}));

export const SESSION_CHANGED = "tasmade-session-changed";

export function notifySessionChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(SESSION_CHANGED));
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel(SESSION_CHANGED);
    channel.postMessage("changed");
    channel.close();
  }
}
