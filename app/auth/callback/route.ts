import { createClient } from "@/lib/supabase/server";
import {
  requireRegisteredCustomer,
  signOutCustomer,
} from "@/lib/auth/customer";
import { checkoutReturnPath } from "@/lib/checkout-payment";
import { orderTrackingPath, trackingOrderId } from "@/lib/order-tracking-path";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const google = params.get("flow") === "google";
  const errorPage =
    google && params.get("mode") === "signup" ? "/signup" : "/login";
  const checkout =
    google && params.get("next") === "checkout"
      ? checkoutReturnPath(params.get("order"), params.get("attempt"))
      : null;
  const complaint = google && params.get("next") === "complaint";
  const orders = google && params.get("next") === "orders";
  const order = orders ? trackingOrderId(params.get("order")) : null;
  function errorDestination(error: string) {
    const query = new URLSearchParams({ error });
    if (checkout) {
      query.set("next", "checkout");
      for (const [key, value] of new URLSearchParams(checkout.split("?")[1])) {
        query.set(key, value);
      }
    } else if (orders) {
      query.set("next", "orders");
      if (order) query.set("order", order);
    } else if (complaint) query.set("next", "complaint");
    return `${errorPage}?${query}`;
  }
  let destination = errorDestination(google ? "google" : "confirmation");
  try {
    const supabase = await createClient();
    const code = params.get("code");
    const tokenHash = params.get("token_hash");
    const result = code
      ? await supabase.auth.exchangeCodeForSession(code)
      : tokenHash && params.get("type") === "email"
        ? await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: "email",
          })
        : null;
    if (result && !result.error) {
      try {
        await requireRegisteredCustomer(supabase);
        destination =
          checkout ??
          (orders
            ? orderTrackingPath(order)
            : complaint
              ? "/complaint"
              : "/profile");
      } catch {
        destination = errorDestination("account");
        await signOutCustomer(supabase);
      }
    }
  } catch {
    // Never log callback codes or email confirmation tokens.
  }
  return new Response(null, {
    status: 303,
    headers: {
      Location: destination,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
