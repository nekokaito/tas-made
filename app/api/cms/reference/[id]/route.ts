import { requireAdmin } from "@/lib/cms/auth";
import { CmsError, checkDatabase } from "@/lib/cms/errors";
import { endpoint } from "@/lib/cms/http";
import { uuid } from "@/lib/cms/schemas";
import { z } from "zod";
import { requestImagePreview } from "@/lib/custom-request-media";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  let image: Response | undefined;
  const result = await endpoint(async () => {
    const { supabase } = await requireAdmin();
    const size = z
      .enum(["thumbnail", "preview", "original"])
      .parse(new URL(request.url).searchParams.get("size") ?? "preview");
    const id = uuid.parse((await context.params).id);
    const item = await supabase
      .from("custom_orders")
      .select("reference_image_public_id")
      .eq("id", id)
      .maybeSingle();
    checkDatabase(item.error);
    if (!item.data?.reference_image_public_id)
      throw new CmsError(404, "Reference image not found.");
    image = await requestImagePreview(
      item.data.reference_image_public_id,
      size,
    );
    return { ok: true };
  });
  return image ?? result;
}
