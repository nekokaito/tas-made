import { requireAdmin } from "@/lib/cms/auth";
import { CmsError, checkDatabase } from "@/lib/cms/errors";
import { endpoint } from "@/lib/cms/http";
import { uuid } from "@/lib/cms/schemas";
import { requestImageUrl } from "@/lib/custom-request-media";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  let signedUrl = "";
  const result = await endpoint(async () => {
    const { supabase } = await requireAdmin();
    const id = uuid.parse((await context.params).id);
    const item = await supabase
      .from("custom_orders")
      .select("reference_image_public_id")
      .eq("id", id)
      .maybeSingle();
    checkDatabase(item.error);
    if (!item.data?.reference_image_public_id)
      throw new CmsError(404, "Reference image not found.");
    signedUrl = await requestImageUrl(item.data.reference_image_public_id);
    return { ok: true };
  });
  if (!signedUrl) return result;
  return new Response(null, {
    status: 302,
    headers: {
      Location: signedUrl,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
