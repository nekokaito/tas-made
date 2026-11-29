export function productImageError(files: File[]): string {
  if (files.length !== 1) return "Choose one product image at a time.";
  const file = files[0];
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    return "Choose a JPEG, PNG or WebP image.";
  if (!file.size) return "Choose an image that isn't empty.";
  if (file.size > 4 * 1024 * 1024) return "Choose an image up to 4 MiB.";
  return "";
}
