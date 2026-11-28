import "server-only";
import { randomUUID } from "node:crypto";
import type { UploadApiResponse } from "cloudinary";
import { getCloudinary } from "@/lib/cloudinary";
import { CmsError } from "./errors";
import type { createClient } from "@/lib/supabase/server";

const limit = 4 * 1024 * 1024;
export async function readProductForm(request: Request) {
  const contentType = request.headers.get("content-type") || "";
  const reader = request.body?.getReader();
  if (!reader) throw new CmsError(400, "Product data is required.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit + 65536) {
      await reader.cancel();
      throw new CmsError(413, "Use an image smaller than 4 MiB.");
    }
    chunks.push(value);
  }
  let form: FormData;
  try {
    form = await new Response(Buffer.concat(chunks), {
      headers: { "Content-Type": contentType },
    }).formData();
  } catch {
    throw new CmsError(400, "Invalid product form.");
  }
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
  if (file.size > limit)
    throw new CmsError(413, "Use an image smaller than 4 MiB.");
  const buffer = Buffer.from(await file.arrayBuffer());
  const jpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const png = buffer
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const webp =
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP";
  if (!jpeg && !png && !webp)
    throw new CmsError(400, "Choose a JPEG, PNG, or WebP image.");
  const cloudinary = getCloudinary();
  const publicId = `tasmade/products/${randomUUID()}`;
  return new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        public_id: publicId,
        resource_type: "image",
        type: "upload",
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
        overwrite: false,
      },
      (error, result) => {
        if (error || !result) {
          // A lost upload response may still leave an asset at the chosen ID.
          console.error("CMS uncertain upload needs cleanup check", {
            publicId,
          });
          reject(
            new CmsError(
              502,
              "Image upload failed. Your product has not been saved.",
            ),
          );
        } else resolve(result);
      },
    );
    stream.on("error", () => {
      console.error("CMS uncertain upload needs cleanup check", { publicId });
      reject(new CmsError(502, "Image upload failed. Please retry."));
    });
    stream.end(buffer);
  });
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
