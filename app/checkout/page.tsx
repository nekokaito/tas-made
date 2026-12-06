import type { Metadata } from "next";
import { redirect } from "next/navigation";
import CheckoutFlow from "@/components/checkout/CheckoutFlow";
import CheckoutShell from "@/components/checkout/CheckoutShell";
import { requireCustomer } from "@/lib/auth/customer";
import { AuthError } from "@/lib/auth/http";
import { checkoutReturnPath } from "@/lib/checkout-payment";
import { readDeliveryRates } from "@/lib/delivery-rates-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout | Tas Made",
  robots: { index: false, follow: false },
};

interface CheckoutPageProps {
  searchParams: Promise<{ order?: string; attempt?: string }>;
}

export default async function CheckoutPage({
  searchParams,
}: CheckoutPageProps) {
  const session = await requireCustomer().catch(async (error: unknown) => {
    if (error instanceof AuthError && error.status === 401) {
      const { order, attempt } = await searchParams;
      const returnPath = checkoutReturnPath(order, attempt);
      redirect(
        `/login?next=checkout${returnPath.includes("?") ? "&" + returnPath.split("?")[1] : ""}`,
      );
    }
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
  const { data: rates, error } = await readDeliveryRates(session.supabase);
  if (error)
    console.error("Could not load checkout delivery charges", {
      code: error.code,
    });
  return (
    <CheckoutShell>
      <CheckoutFlow
        key={id}
        customerId={id}
        contact={{ name, email, phone: phone ?? "" }}
        deliveryRates={
          rates && { inside: rates.inside, outside: rates.outside }
        }
      />
    </CheckoutShell>
  );
}
