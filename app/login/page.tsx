import type { Metadata } from "next";
import CustomerAuth from "@/components/auth/customer-auth";
import { loginMessage } from "@/lib/auth/login-message";
import { checkoutReturnPath } from "@/lib/checkout-payment";
import { orderTrackingPath } from "@/lib/order-tracking-path";

export const metadata: Metadata = {
  title: "Log in | Tas Made",
  robots: { index: false, follow: false },
};
interface LoginPageProps {
  searchParams: Promise<{
    error?: string;
    reset?: string;
    next?: string;
    order?: string;
    attempt?: string;
  }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error, reset, next, order, attempt } = await searchParams;
  return (
    <CustomerAuth
      key="login"
      mode="login"
      initialError={loginMessage(error)}
      initialNotice={
        reset === "success"
          ? "Password updated. Log in with your new password."
          : undefined
      }
      successPath={
        next === "checkout"
          ? checkoutReturnPath(order, attempt)
          : next === "orders"
            ? orderTrackingPath(order)
            : next === "complaint"
              ? "/complaint"
              : "/profile"
      }
    />
  );
}
