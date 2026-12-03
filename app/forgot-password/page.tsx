import type { Metadata } from "next";
import CustomerAuth from "@/components/auth/customer-auth";

export const metadata: Metadata = {
  title: "Reset your password | Tas Made",
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return <CustomerAuth mode="recovery" />;
}
