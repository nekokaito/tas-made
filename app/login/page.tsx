import type { Metadata } from "next";
import CustomerAuth from "@/components/auth/customer-auth";
import { loginMessage } from "@/lib/auth/login-message";
import { checkoutReturnPath } from "@/lib/checkout-payment";

export const metadata: Metadata = {
  title: "Log in | Tas Made",
  robots: { index: false, follow: false },
};
interface LoginPageProps {
  searchParams: Promise<{
    error?: string;
    next?: string;
    order?: string;
    attempt?: string;
  }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error, next, order, attempt } = await searchParams;
  return (
    <CustomerAuth
      mode="login"
      initialError={loginMessage(error)}
      successPath={
        next === "checkout" ? checkoutReturnPath(order, attempt) : "/profile"
      }
    />
  );
}
