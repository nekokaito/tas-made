import type { Metadata } from "next";
import CustomerAuth from "@/components/auth/customer-auth";
import { loginMessage } from "@/lib/auth/login-message";

export const metadata: Metadata = {
  title: "Log in | Tas Made",
  robots: { index: false, follow: false },
};
interface LoginPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error } = await searchParams;
  return <CustomerAuth mode="login" initialError={loginMessage(error)} />;
}
