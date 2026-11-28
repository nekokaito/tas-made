import "server-only";
import { randomUUID } from "node:crypto";
import { readImageForm, uploadImage } from "@/lib/media";
import { getCloudinary } from "@/lib/cloudinary";
import { CmsError } from "./errors";
import type { createClient } from "@/lib/supabase/server";

export async function readProductForm(request: Request) {
  const form = await readImageForm(request);
  const data = form.get("data");
  if (typeof data !== "string")
    throw new CmsError(400, "Product details are required.");
  const image = form.get("image");
  return {
    data: JSON.parse(data) as unknown,
    image: image instanceof File && image.size ? image : null,
  };
}

export async function uploadProductImage(file: File) {
  return uploadImage(file, `tasmade/products/${randomUUID()}`);
}

export async function cleanupProductImage(
  supabase: Awaited<ReturnType<typeof createClient>>,
  publicId: string,
) {
  // Only server-generated product assets are eligible for automatic cleanup.
  if (!/^tasmade\/products\/[a-f0-9-]{36}$/.test(publicId)) return;
  try {
    const references = await supabase
      .from("products")
      .select("id")
      .eq("image_public_id", publicId)
      .limit(1);
    if (references.error || references.data?.length) {
      if (references.error)
        console.error("CMS media cleanup deferred", {
          publicId,
          code: references.error.code,
        });
      return;
    }
    const result = await getCloudinary().uploader.destroy(publicId, {
      resource_type: "image",
      type: "upload",
      invalidate: true,
    });
    if (!["ok", "not found"].includes(result.result))
      throw new Error("CleanupIncomplete");
  } catch {
    // Public product ID is safe to log and provides an operational retry reference.
    console.error("CMS media cleanup needs retry", { publicId });
  }
}
