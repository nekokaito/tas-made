import { z } from "zod";
import { requireCustomer } from "@/lib/auth/customer";
import { AuthError, authEndpoint, readJson, sameOrigin } from "@/lib/auth/http";

const preference = z
  .object({ customerId: z.string().uuid(), enabled: z.boolean() })
  .strict();

export function GET() {
  return authEndpoint(async () => {
    const { customer, supabase } = await requireCustomer();
    const { data, error } = await supabase
      .from("users")
      .select("notification_email_enabled")
      .eq("id", customer.id)
      .single();
    if (error || !data)
      throw new AuthError(503, "Could not load your email preference.");
    return { enabled: data.notification_email_enabled };
  });
}

export function PATCH(request: Request) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const { customer, supabase } = await requireCustomer();
    const { customerId, enabled } = preference.parse(await readJson(request));
    if (customerId !== customer.id)
      throw new AuthError(403, "Your account changed. Please reload.");
    const { data, error } = await supabase.rpc(
      "customer_save_notification_email",
      { p_enabled: enabled },
    );
    if (error || typeof data !== "boolean")
      throw new AuthError(503, "Could not save your email preference.");
    return { enabled: data };
  });
}
