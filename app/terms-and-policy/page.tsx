import type { Metadata } from "next";
import TermsAndPolicy from "@/components/terms-and-policy/TermsAndPolicy";

export const metadata: Metadata = {
  title: "Terms and Policy | Tas Made",
  description:
    "Tas Made’s terms for handmade products, custom requests, payments, delivery, returns, and privacy.",
};

export default function TermsAndPolicyPage() {
  return <TermsAndPolicy />;
}
