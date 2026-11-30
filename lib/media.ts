import "server-only";
import type { UploadApiOptions, UploadApiResponse } from "cloudinary";
import { getCloudinary } from "@/lib/cloudinary";
import { CmsError } from "@/lib/cms/errors";

export const IMAGE_LIMIT = 4 * 1024 * 1024;
const limit = IMAGE_LIMIT;
export async function readImageForm(request: Request) {
  const contentType = request.headers.get("content-type") || "";
  const reader = request.body?.getReader();
  if (!reader) throw new CmsError(400, "Image data is required.");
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
    throw new CmsError(400, "Invalid image form.");
  }
  return form;
}

export async function uploadImage(
  file: File,
  publicId: string,
  options: UploadApiOptions = {},
) {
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
  return new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        ...options,
        public_id: publicId,
        resource_type: "image",
        type: options.type === "authenticated" ? "authenticated" : "upload",
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
        overwrite: false,
      },
      (error, result) => {
        if (error || !result) {
          // A lost upload response may still leave an asset at the chosen ID.
          console.error("Image upload needs cleanup check", {
            publicId,
          });
          reject(new CmsError(502, "Image upload failed. Please retry."));
        } else resolve(result);
      },
    );
    stream.on("error", () => {
      console.error("Image upload needs cleanup check", { publicId });
      reject(new CmsError(502, "Image upload failed. Please retry."));
    });
    stream.end(buffer);
  });
}
