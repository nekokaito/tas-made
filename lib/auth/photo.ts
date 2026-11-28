import "server-only";
import { getCloudinary } from "@/lib/cloudinary";
import type { createClient } from "@/lib/supabase/server";

export async function cleanupCustomerPhoto(
  supabase: Awaited<ReturnType<typeof createClient>>,
  customerId: string,
  publicId: string,
) {
  const prefix = `tasmade/users/${customerId}/`;
  if (
    !publicId.startsWith(prefix) ||
    !/^[a-f0-9-]{36}$/.test(publicId.slice(prefix.length))
  )
    return;
  try {
    const current = await supabase
      .from("users")
      .select("image_public_id")
      .eq("id", customerId)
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
    console.error("Customer photo cleanup needs retry", { publicId });
  }
}
