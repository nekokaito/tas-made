"use client";

import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOnboardingStore } from "@/lib/onboarding-store";

interface GettingStartedButtonProps {
  customerId: string;
}

export default function GettingStartedButton({
  customerId,
}: GettingStartedButtonProps) {
  const replay = useOnboardingStore((state) => state.replay);
  return (
    <Button
      type="button"
      variant="outline"
      className="mt-5 rounded-full"
      onClick={() => replay(customerId)}
    >
      <BookOpen aria-hidden="true" />
      Getting Started
    </Button>
  );
}
