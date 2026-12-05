import "server-only";
import { getCloudinary } from "@/lib/cloudinary";
import type { createClient } from "@/lib/supabase/server";

export async function cleanupProfilePhoto(
  supabase: Awaited<ReturnType<typeof createClient>>,
  table: "users" | "admins",
  accountId: string,
  publicId: string,
) {
  const prefix = `tasmade/${table}/${accountId}/`;
  if (
    !publicId.startsWith(prefix) ||
    !/^[a-f0-9-]{36}$/.test(publicId.slice(prefix.length))
  )
    return;
  try {
    const current = await supabase
      .from(table)
      .select("image_public_id")
      .eq("id", accountId)
      .maybeSingle();
    // A blocked/hidden profile is uncertain, never evidence of no reference.
    if (current.error || !current.data)
      throw new Error("PhotoReferenceCheckFailed");
    if (current.data.image_public_id === publicId) return;
    const result = await getCloudinary().uploader.destroy(publicId, {
      resource_type: "image",
      type: "upload",
      invalidate: true,
    });
    if (!["ok", "not found"].includes(result.result))
      throw new Error("PhotoCleanupIncomplete");
  } catch {
    console.error("Profile photo cleanup needs retry", { publicId });
  }
}
