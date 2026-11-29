export function customerPhotoUrl(imageUrl: string, size: 64 | 192): string {
  try {
    const url = new URL(imageUrl);
    if (
      url.protocol === "https:" &&
      url.hostname === "res.cloudinary.com" &&
      /^\/[^/]+\/image\/upload\//.test(url.pathname)
    ) {
      url.pathname = url.pathname.replace(
        "/image/upload/",
        `/image/upload/c_fill,g_auto,w_${size},h_${size}/q_auto:eco/f_auto/`,
      );
      return url.toString();
    }
  } catch {
    // Local previews and legacy image references do not use Cloudinary URLs.
  }
  return imageUrl;
}
