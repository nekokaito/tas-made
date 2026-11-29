"use client";

import { useQuery } from "@tanstack/react-query";
import type { Database } from "@/types/database";

type Customer = Pick<
  Database["public"]["Tables"]["users"]["Row"],
  "id" | "name" | "email" | "phone" | "image_url" | "created_at"
>;

export function useCustomerSession() {
  return useQuery({
    queryKey: ["customer", "session"],
    queryFn: async ({ signal }) => {
      const response = await fetch("/api/auth/session", {
        cache: "no-store",
        signal,
      });
      if (response.status === 401) return null;
      if (!response.ok)
        throw new Error(
          "Your profile is unavailable. Please try again or sign in.",
        );
      return (await response.json()) as { customer: Customer };
    },
    retry: false,
  });
}
