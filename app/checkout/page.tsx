import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Checkout from "@/components/checkout/Checkout";
import CheckoutShell from "@/components/checkout/CheckoutShell";
import { requireCustomer } from "@/lib/auth/customer";
import { AuthError } from "@/lib/auth/http";

export const metadata: Metadata = {
  title: "Checkout | Tas Made",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  const session = await requireCustomer().catch((error: unknown) => {
    if (error instanceof AuthError && error.status === 401)
      redirect("/login?next=checkout");
    if (error instanceof AuthError) return { error: error.message };
    throw error;
  });

  if ("error" in session)
    return (
      <CheckoutShell>
        <p role="alert">{session.error}</p>
      </CheckoutShell>
    );

  const { id, name, email, phone } = session.customer;
  return (
    <CheckoutShell>
      <Checkout key={id} contact={{ name, email, phone: phone ?? "" }} />
    </CheckoutShell>
  );
}
