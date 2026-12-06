import { z } from "zod";
import { AuthError, authEndpoint, readJson, sameOrigin } from "@/lib/auth/http";
import { checkoutId } from "@/lib/checkout-payment";
import { createClient } from "@/lib/supabase/server";

const googleLoginInput = z.object({
  mode: z.enum(["login", "signup"]),
  checkout: z.boolean(),
  complaint: z.boolean().optional(),
  orders: z.boolean().optional(),
  order: checkoutId.optional(),
  attempt: checkoutId.optional(),
});

export async function POST(request: Request) {
  return authEndpoint(async () => {
    const origin = request.headers.get("origin");
    if (!origin || !sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");

    const { mode, checkout, complaint, orders, order, attempt } =
      googleLoginInput.parse(await readJson(request));
    const callback = new URL("/auth/callback", origin);
    callback.searchParams.set("flow", "google");
    if (mode === "signup") callback.searchParams.set("mode", mode);
    if (checkout) {
      callback.searchParams.set("next", "checkout");
      if (order) callback.searchParams.set("order", order);
      else if (attempt) callback.searchParams.set("attempt", attempt);
    } else if (complaint) {
      callback.searchParams.set("next", "complaint");
    } else if (orders) {
      callback.searchParams.set("next", "orders");
      if (order) callback.searchParams.set("order", order);
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callback.href, skipBrowserRedirect: true },
    });
    if (error || !data.url) {
      throw new AuthError(
        error?.status === 429 ? 429 : 503,
        "Google sign-in is unavailable. Please try again.",
      );
    }
    return { url: data.url };
  });
}
