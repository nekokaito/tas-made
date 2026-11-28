import type { Metadata } from "next";
import CustomerAuth from "@/components/auth/customer-auth";

export const metadata: Metadata = {
  title: "Sign up | Tas Made",
  robots: { index: false, follow: false },
};
export default function SignupPage() {
  return <CustomerAuth mode="signup" />;
}
