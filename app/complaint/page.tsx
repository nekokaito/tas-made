import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ComplaintForm from "@/components/complaint/ComplaintForm";
import { requireCustomer } from "@/lib/auth/customer";
import { AuthError } from "@/lib/auth/http";

export const metadata: Metadata = {
  title: "Send a complaint | Tas Made",
  robots: { index: false, follow: false },
};

export default async function ComplaintPage() {
  const { customer } = await requireCustomer().catch((error: unknown) => {
    if (error instanceof AuthError && [401, 403].includes(error.status)) {
      redirect("/login?next=complaint");
    }
    throw error;
  });
  return <ComplaintForm key={customer.id} customerId={customer.id} />;
}
