import type { Metadata } from "next";
import ComplaintForm from "@/components/complaint/ComplaintForm";

export const metadata: Metadata = {
  title: "Send a complaint | Tas Made",
  robots: { index: false, follow: false },
};

export default function ComplaintPage() {
  return <ComplaintForm />;
}
