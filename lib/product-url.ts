import type { Product } from "@/types/product";

export function productHref(
  product: Pick<Product, "id" | "name" | "productCode">,
) {
  if (!product.productCode || !/^TAS-PR[0-9]{3,}$/i.test(product.productCode))
    return `/product/${encodeURIComponent(product.id)}`;
  const name = product.name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  return `/${product.productCode.toLowerCase()}_${encodeURIComponent(name || "product")}`;
}

export function productCodeFromSlug(slug: string) {
  return /^(tas-pr[0-9]{3,})_[^/]+$/i.exec(slug)?.[1].toUpperCase();
}

export function isProductPath(pathname: string) {
  return (
    pathname.startsWith("/product/") ||
    Boolean(productCodeFromSlug(pathname.replace(/^\//, "").replace(/\/$/, "")))
  );
}
