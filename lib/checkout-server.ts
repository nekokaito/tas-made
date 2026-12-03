import "server-only";
import type { requireCustomer } from "@/lib/auth/customer";
import { AuthError } from "@/lib/auth/http";
import { parseCheckoutOrder } from "@/lib/checkout-payment";

export function checkCheckoutError(
  error: { code: string; message: string } | null,
) {
  if (!error) return;
  const expected = /^PT(400|404|409|503)$/.exec(error.code);
  if (expected) throw new AuthError(Number(expected[1]), error.message);
  if (error.code === "42501")
    throw new AuthError(403, "This customer account is unavailable.");
  if (error.code === "23505")
    throw new AuthError(
      409,
      "This reference is already in use. Reload checkout before retrying.",
    );
  console.error("Checkout database operation failed", { code: error.code });
  throw new AuthError(
    503,
    "Checkout is temporarily unavailable. Please try again.",
  );
}

export async function getCheckoutOrder(
  supabase: Awaited<ReturnType<typeof requireCustomer>>["supabase"],
  id: string,
) {
  const { data, error } = await supabase.rpc("customer_checkout_status", {
    p_id: id,
  });
  checkCheckoutError(error);
  const result = parseCheckoutOrder(data);
  if (!result.success) {
    console.error("Checkout database returned an invalid order");
    throw new AuthError(
      503,
      "We couldn't load your checkout order. Please try again.",
    );
  }
  return result.data;
}
