"use client";

import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import { authRequest } from "@/lib/auth/client";
import { useBagDrawer } from "@/lib/bag-drawer-store";
import {
  canOfferOnboarding,
  shouldOpenOnboarding,
  type CustomerOnboardingStatus,
} from "@/lib/onboarding";
import {
  pendingOnboarding,
  rememberOnboarding,
  syncOnboarding,
} from "@/lib/onboarding-progress";
import { useOnboardingStore } from "@/lib/onboarding-store";

const OnboardingDialog = dynamic(() => import("./OnboardingDialog"), {
  ssr: false,
});

interface CustomerOnboardingProps {
  customerId: string;
}

function CustomerOnboarding({ customerId }: CustomerOnboardingProps) {
  const pathname = usePathname();
  const bagOpen = useBagDrawer((state) => state.isOpen);
  const replayCustomer = useOnboardingStore((state) => state.replayCustomer);
  const verifiedSignupCustomer = useOnboardingStore(
    (state) => state.verifiedSignupCustomer,
  );
  const alreadyPresented = useOnboardingStore((state) =>
    state.presentedFor.has(customerId),
  );
  const present = useOnboardingStore((state) => state.present);
  const [touring, setTouring] = useState(false);
  const [visible, setVisible] = useState(false);
  const onPresented = useCallback(() => {
    setVisible(true);
    present(customerId);
  }, [customerId, present]);
  const onUnmount = useCallback(() => {
    setVisible(false);
    setTouring(false);
  }, []);
  const cache = useQueryClient();
  const allowed = canOfferOnboarding(pathname, bagOpen);
  const key = ["customer", "onboarding", customerId] as const;
  const status = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => {
      const pending = pendingOnboarding(customerId);
      if (!pending)
        return authRequest<CustomerOnboardingStatus>("onboarding", { signal });
      try {
        return await syncOnboarding(customerId, pending, signal);
      } catch (error) {
        if (signal.aborted) throw error;
        return { customerId, status: pending };
      }
    },
    enabled: allowed,
    retry: false,
    refetchOnWindowFocus: false,
  });

  if (
    (!allowed && !(touring && pathname === "/checkout")) ||
    (!visible &&
      !shouldOpenOnboarding({
        customerId,
        status: status.data,
        replayCustomer,
        verifiedSignupCustomer,
        alreadyPresented,
      }))
  )
    return null;

  return (
    <OnboardingDialog
      onPresented={onPresented}
      onUnmount={onUnmount}
      onTourStart={() => setTouring(true)}
      onClosed={(result) => {
        const pending = rememberOnboarding(customerId, result);
        void cache.cancelQueries({ queryKey: key, exact: true });
        cache.setQueryData<CustomerOnboardingStatus>(key, (previous) => ({
          customerId,
          status: previous?.status === "completed" ? "completed" : pending,
        }));
        setVisible(false);
        setTouring(false);
        // Exit immediately and keep unsynced progress for the next visit.
        void syncOnboarding(customerId, pending).catch(() =>
          console.warn("Getting Started progress is waiting to sync."),
        );
      }}
    />
  );
}

export default function OnboardingEntry() {
  const session = useCustomerSession();
  const customerId = session.isSuccess ? session.data?.customer.id : undefined;
  return customerId ? (
    <CustomerOnboarding key={customerId} customerId={customerId} />
  ) : null;
}
