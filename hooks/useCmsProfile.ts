"use client";

import { createContext, useContext } from "react";
import type { Database } from "@/types/database";

export type CmsAdminProfile = Pick<
  Database["public"]["Tables"]["admins"]["Row"],
  "name" | "email" | "phone" | "image_url"
>;

export const CmsProfileContext = createContext<{
  profile: CmsAdminProfile;
  updateProfile: (changes: Partial<CmsAdminProfile>) => void;
} | null>(null);

export function useCmsProfile() {
  const context = useContext(CmsProfileContext);
  if (!context)
    throw new Error("The admin profile is unavailable outside the CMS.");
  return context;
}
