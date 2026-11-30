import { z } from "zod";
import { requireCustomer } from "@/lib/auth/customer";
import { AuthError, authEndpoint } from "@/lib/auth/http";
import { requestImageUrl } from "@/lib/custom-request-media";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  let signedUrl = "";
  const response = await authEndpoint(async () => {
    const { supabase, customer } = await requireCustomer();
    const id = z
      .string()
      .uuid()
      .parse((await context.params).id);
    const result = await supabase
      .from("custom_orders")
      .select("reference_image_public_id")
      .eq("id", id)
      .eq("user_id", customer.id)
      .maybeSingle();
    if (result.error)
      throw new AuthError(503, "Reference image unavailable. Please retry.");
    if (!result.data?.reference_image_public_id)
      throw new AuthError(404, "Reference image not found.");
    signedUrl = await requestImageUrl(result.data.reference_image_public_id);
    return { ok: true };
  });
  if (!signedUrl) return response;
  return new Response(null, {
    status: 302,
    headers: {
      Location: signedUrl,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      Vary: "Cookie",
    },
  });
}
