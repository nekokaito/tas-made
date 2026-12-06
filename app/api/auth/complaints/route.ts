import { z } from "zod";
import { moderatedText } from "@/lib/moderated-text";
import { authEndpoint, AuthError, readJson, sameOrigin } from "@/lib/auth/http";
import { createClient } from "@/lib/supabase/server";

const complaintInput = z
  .object({
    id: z.string().uuid(),
    message: moderatedText(
      z
        .string()
        .trim()
        .min(10, "Describe the issue in at least 10 characters.")
        .max(2000),
      "complaint",
    ),
  })
  .strict();

export function POST(request: Request) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const input = complaintInput.parse(await readJson(request));
    const supabase = await createClient();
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
