import { revalidateTag } from "next/cache";
import { requireCustomer } from "@/lib/auth/customer";
import { AuthError, authEndpoint, readJson, sameOrigin } from "@/lib/auth/http";
import { checkoutId, checkoutPayment } from "@/lib/checkout-payment";
import { checkCheckoutError, getCheckoutOrder } from "@/lib/checkout-server";

interface CheckoutRoute {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: CheckoutRoute) {
  return authEndpoint(async () => {
    const { supabase } = await requireCustomer();
    return getCheckoutOrder(supabase, checkoutId.parse((await params).id));
  });
}

export async function POST(request: Request, { params }: CheckoutRoute) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const { supabase } = await requireCustomer();
    const order = checkoutId.parse((await params).id);
    const { id, sender, transaction } = checkoutPayment.parse(
      await readJson(request),
    );
    const { error } = await supabase.rpc("customer_submit_checkout_payment", {
      p_id: order,
      p_submission_id: id,
      p_sender: sender,
      p_transaction: transaction,
    });
    checkCheckoutError(error);
    revalidateTag("storefront-catalog", { expire: 0 });
    return getCheckoutOrder(supabase, order);
  });
}
