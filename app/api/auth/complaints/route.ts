import { z } from "zod";
import { authEndpoint, AuthError, readJson, sameOrigin } from "@/lib/auth/http";
import { requireCustomer } from "@/lib/auth/customer";

const complaintInput = z
  .object({
    id: z.string().uuid(),
    customerId: z.string().uuid(),
    message: z
      .string()
      .trim()
      .min(10, "Describe the issue in at least 10 characters.")
      .max(2000),
  })
  .strict();

export function POST(request: Request) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const { supabase, customer } = await requireCustomer();
    const input = complaintInput.parse(await readJson(request));
    if (input.customerId !== customer.id)
      throw new AuthError(403, "Your account changed. Please reload.");
    const { error } = await supabase.rpc("customer_submit_complaint", {
      p_id: input.id,
      p_message: input.message,
    });
    if (error?.code === "P0429")
      throw new AuthError(
        429,
        "Please wait a minute before sending another complaint.",
      );
    if (error?.code === "42501")
      throw new AuthError(403, "Your account cannot submit a complaint.");
    if (error?.code === "23505")
      throw new AuthError(
        409,
        "This complaint was already submitted. Edit it to send another.",
      );
    if (error)
      throw new AuthError(
        503,
        "Could not send the complaint. Please try again.",
      );
    return { ok: true };
  });
}
