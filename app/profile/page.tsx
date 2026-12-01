import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireCustomer } from "@/lib/auth/customer";
import { AuthError } from "@/lib/auth/http";
import CustomerProfile from "@/components/profile/CustomerProfile";
import ProfileError from "@/components/profile/ProfileError";
export const metadata: Metadata = {
  title: "Your account | Tas Made",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await requireCustomer().catch((error: unknown) => {
    if (error instanceof AuthError && error.status === 401) redirect("/login");
    if (error instanceof AuthError) return { error: error.message };
    throw error;
  });
  if ("error" in session) return <ProfileError message={session.error} />;
  return <CustomerProfile customer={session.customer} />;
}
