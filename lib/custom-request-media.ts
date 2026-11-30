import "server-only";
import { getCloudinary } from "@/lib/cloudinary";
import { CmsError } from "@/lib/cms/errors";
import type { createClient } from "@/lib/supabase/server";

export const REQUEST_IMAGE_PREVIEWS = {
  "admin-thumbnail": { crop: "limit", width: 128, quality: 40, format: "webp" },
  thumbnail: { crop: "limit", width: 256, quality: "auto:eco", format: "webp" },
  preview: { crop: "limit", width: 640, quality: "auto:eco", format: "webp" },
} as const;

export async function requestImagePreview(
  publicId: string,
  size: keyof typeof REQUEST_IMAGE_PREVIEWS | "original",
) {
  const cloudinary = getCloudinary();
  const transformation =
    size === "original" ? {} : REQUEST_IMAGE_PREVIEWS[size];
  const url = cloudinary.url(publicId, {
    resource_type: "image",
    type: "authenticated",
    secure: true,
    sign_url: true,
    ...transformation,
  });
  const load = () =>
    fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15000) });
  try {
    let image = await load();
    // Older authenticated uploads have no eager derivatives yet.
    if (size !== "original" && [401, 404].includes(image.status)) {
      await image.body?.cancel();
      await cloudinary.uploader.explicit(publicId, {
        resource_type: "image",
        type: "authenticated",
        eager: [transformation],
      });
      image = await load();
    }
    const contentType = image.headers.get("Content-Type")?.split(";")[0];
    if (
      !image.ok ||
      !image.body ||
      !contentType ||
      !["image/jpeg", "image/png", "image/webp"].includes(contentType)
    ) {
      await image.body?.cancel();
      throw new Error("ReferenceDeliveryFailed");
    }
    // Keep permanent Cloudinary signatures server-side so blocking stays effective.
    return new Response(image.body, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
        Vary: "Cookie",
      },
    });
  } catch {
    throw new CmsError(502, "Reference image unavailable. Please retry.");
  }
}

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
