import "server-only";
import { getCloudinary } from "@/lib/cloudinary";
import { CmsError } from "@/lib/cms/errors";
import type { createClient } from "@/lib/supabase/server";

export async function cleanupRequestImage(
  supabase: Awaited<ReturnType<typeof createClient>>,
  customerId: string,
  requestId: string,
  publicId: string,
) {
  if (publicId !== `tasmade/custom-orders/${customerId}/${requestId}`) return;
  try {
    const reference = await supabase
      .from("custom_orders")
      .select("reference_image_public_id")
      .eq("id", requestId)
      .eq("user_id", customerId)
      .maybeSingle();
    if (reference.error) throw new Error("ReferenceCheckFailed");
    if (reference.data?.reference_image_public_id === publicId) return;
    // RLS can hide a committed request after the customer is blocked.
    const profile = await supabase
      .from("users")
      .select("id")
      .eq("id", customerId)
      .maybeSingle();
    if (profile.error || !profile.data) throw new Error("ProfileUnavailable");
    const result = await getCloudinary().uploader.destroy(publicId, {
      resource_type: "image",
      type: "authenticated",
      invalidate: true,
    });
    if (!["ok", "not found"].includes(result.result))
      throw new Error("CleanupIncomplete");
  } catch {
    console.error("Custom request image cleanup needs retry", { requestId });
  }
}

export async function requestImageUrl(publicId: string) {
  const cloudinary = getCloudinary();
  const asset = await cloudinary.api.resource(publicId, {
    resource_type: "image",
    type: "authenticated",
  });
  if (!["jpg", "jpeg", "png", "webp"].includes(asset.format))
    throw new CmsError(400, "Unsupported reference image format.");
  return cloudinary.utils.private_download_url(publicId, asset.format, {
    resource_type: "image",
    type: "authenticated",
    expires_at: Math.floor(Date.now() / 1000) + 60,
    attachment: false,
  });
}
