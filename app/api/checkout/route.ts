import { requireCustomer } from "@/lib/auth/customer";
import { AuthError, authEndpoint, readJson, sameOrigin } from "@/lib/auth/http";
import { checkoutStart } from "@/lib/checkout-payment";
import { checkCheckoutError, getCheckoutOrder } from "@/lib/checkout-server";

export async function POST(request: Request) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const { supabase } = await requireCustomer();
    const { id, delivery, items, total } = checkoutStart.parse(
      await readJson(request),
    );
    const { error } = await supabase.rpc("customer_start_checkout", {
      p_id: id,
      p_delivery: delivery,
      p_items: items,
      p_total: total,
    });
    checkCheckoutError(error);
    return getCheckoutOrder(supabase, id);
  });
}
