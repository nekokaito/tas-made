import type { Metadata } from "next";
import CustomerAuth from "@/components/auth/customer-auth";

export const metadata: Metadata = {
  title: "Log in | Tas Made",
  robots: { index: false, follow: false },
};
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const message =
    error === "confirmation"
      ? "This confirmation link is invalid or has expired. Try logging in if you've already confirmed your email."
      : error === "account"
        ? "Your customer account is unavailable. Please contact the store for help."
        : "";
  return <CustomerAuth mode="login" initialError={message} />;
}
