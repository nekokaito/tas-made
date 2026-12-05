import { randomUUID } from "node:crypto";
import { cleanupProfilePhoto } from "@/lib/auth/photo";
import { requireAdmin, sameOrigin } from "@/lib/cms/auth";
import { checkDatabase, CmsError } from "@/lib/cms/errors";
import { endpoint } from "@/lib/cms/http";
import { readImageForm, uploadImage } from "@/lib/media";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return endpoint(async () => {
    if (!sameOrigin(request))
      throw new CmsError(403, "Invalid request origin.");
    const { supabase, admin } = await requireAdmin();
    const form = await readImageForm(request);
    const file = form.get("image");
    if (!(file instanceof File) || !file.size)
      throw new CmsError(400, "Choose a profile photo.");

    const asset = await uploadImage(
      file,
      `tasmade/admins/${admin.id}/${randomUUID()}`,
      {
        transformation: [
          { width: 512, height: 512, crop: "fill", gravity: "auto" },
        ],
      },
    );
    const result = await supabase.rpc("cms_save_admin_photo", {
      p_image_url: asset.secure_url,
      p_public_id: asset.public_id,
      p_expected_public_id: admin.image_public_id,
    });
    if (result.error) {
      await cleanupProfilePhoto(supabase, "admins", admin.id, asset.public_id);
      checkDatabase(result.error);
    }
    if (result.data)
      await cleanupProfilePhoto(supabase, "admins", admin.id, result.data);
    return { imageUrl: asset.secure_url };
  });
}
