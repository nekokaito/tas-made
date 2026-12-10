import type { ImageLoaderProps } from "next/image";

export const productImagePlaceholder = "/tas-logo.png";

export function productGridImageLoader({
  src,
  width,
}: ImageLoaderProps): string {
  try {
    const url = new URL(src);
    if (
      url.protocol === "https:" &&
      url.hostname === "res.cloudinary.com" &&
      /^\/[^/]+\/image\/upload\//.test(url.pathname)
    ) {
      url.pathname = url.pathname.replace(
        "/image/upload/",
        `/image/upload/c_limit,w_${width}/q_auto:good/f_auto/`,
      );
      return url.toString();
    }
  } catch {
    // Local placeholder paths do not use Cloudinary delivery transformations.
  }
  return src;
}
