"use client";

import { authRequest } from "@/lib/auth/client";
import type {
  CustomerOnboardingStatus,
  OnboardingResult,
} from "@/lib/onboarding";

type ProgressStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function browserStorage(): ProgressStorage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

function key(customerId: string) {
  return `tasmade:pending-onboarding:${customerId}`;
}

export function pendingOnboarding(
  customerId: string,
  storage = browserStorage(),
): OnboardingResult | undefined {
  try {
    const value = storage?.getItem(key(customerId));
    if (value === "completed" || value === "dismissed") return value;
  } catch {
    // Guide eligibility still works when browser storage is unavailable.
  }
}

export function rememberOnboarding(
  customerId: string,
  result: OnboardingResult,
  storage = browserStorage(),
) {
  const pending =
    pendingOnboarding(customerId, storage) === "completed"
      ? "completed"
      : result;
  try {
    storage?.setItem(key(customerId), pending);
  } catch {
    // The current tab still remembers that it presented the guide.
  }
  return pending;
}

export function forgetSyncedOnboarding(
  customerId: string,
  result: OnboardingResult,
  storage = browserStorage(),
) {
  try {
    if (pendingOnboarding(customerId, storage) === result)
      storage?.removeItem(key(customerId));
  } catch {
    // A retained result can safely be sent again.
  }
}

export async function syncOnboarding(
  customerId: string,
  result: OnboardingResult,
  signal?: AbortSignal,
) {
  const saved = await authRequest<CustomerOnboardingStatus>("onboarding", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ customerId, status: result }),
    signal,
  });
  if (saved.customerId !== customerId)
    throw new Error("The customer changed while saving onboarding.");
  forgetSyncedOnboarding(customerId, result);
  return saved;
}
