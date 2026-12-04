import type { Metadata } from "next";
import CustomerAuth from "@/components/auth/customer-auth";
import { loginMessage } from "@/lib/auth/login-message";

export const metadata: Metadata = {
  title: "Sign up | Tas Made",
  robots: { index: false, follow: false },
};
interface SignupPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const { error } = await searchParams;
  return (
    <CustomerAuth
      key="signup"
      mode="signup"
      initialError={loginMessage(error)}
    />
  );
}
