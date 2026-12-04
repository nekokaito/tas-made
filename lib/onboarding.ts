export const onboardingResults = ["dismissed", "completed"] as const;
export type OnboardingResult = (typeof onboardingResults)[number];
export type OnboardingStatus = "unseen" | OnboardingResult;

export interface CustomerOnboardingStatus {
  customerId: string;
  status: OnboardingStatus;
}

export function canOfferOnboarding(path: string, bagOpen: boolean) {
  return (
    !bagOpen &&
    ![
      "/bag",
      "/login",
      "/signup",
      "/forgot-password",
      "/checkout",
      "/cms",
    ].includes(path) &&
    !path.startsWith("/checkout/") &&
    !path.startsWith("/cms/") &&
    !path.startsWith("/auth/")
  );
}

export function shouldOpenOnboarding({
  customerId,
  status,
  replayCustomer,
  verifiedSignupCustomer,
  alreadyPresented,
}: {
  customerId: string;
  status: CustomerOnboardingStatus | undefined;
  replayCustomer: string | null;
  verifiedSignupCustomer: string | null;
  alreadyPresented: boolean;
}) {
  return (
    replayCustomer === customerId ||
    (!alreadyPresented &&
      (status
        ? status.customerId === customerId && status.status === "unseen"
        : verifiedSignupCustomer === customerId))
  );
}
