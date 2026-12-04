"use client";

import { create } from "zustand";

interface OnboardingState {
  replayCustomer: string | null;
  verifiedSignupCustomer: string | null;
  presentedFor: ReadonlySet<string>;
  replay: (customerId: string) => void;
  verifiedSignup: (customerId: string) => void;
  present: (customerId: string) => void;
}

export const useOnboardingStore = create<OnboardingState>((set) => ({
  replayCustomer: null,
  verifiedSignupCustomer: null,
  presentedFor: new Set(),
  replay: (customerId) => set({ replayCustomer: customerId }),
  verifiedSignup: (customerId) => set({ verifiedSignupCustomer: customerId }),
  present: (customerId) =>
    set(({ presentedFor, replayCustomer, verifiedSignupCustomer }) => ({
      replayCustomer: replayCustomer === customerId ? null : replayCustomer,
      verifiedSignupCustomer:
        verifiedSignupCustomer === customerId ? null : verifiedSignupCustomer,
      presentedFor: new Set([...presentedFor, customerId]),
    })),
}));
