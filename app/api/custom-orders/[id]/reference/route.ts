import { z } from "zod";
import { requireCustomer } from "@/lib/auth/customer";
import { AuthError, authEndpoint } from "@/lib/auth/http";
import { requestImagePreview } from "@/lib/custom-request-media";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  let image: Response | undefined;
  const response = await authEndpoint(async () => {
    const { supabase, customer } = await requireCustomer();
    const size = z
      .enum(["thumbnail", "preview", "original"])
      .parse(new URL(request.url).searchParams.get("size") ?? "preview");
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
    image = await requestImagePreview(
      result.data.reference_image_public_id,
      size,
    );
    return { ok: true };
  });
  return image ?? response;
}
