import { notFound } from "next/navigation";
import ProductDetail from "@/components/products/product-detail";
import { productCodeFromSlug } from "@/lib/product-url";

export default async function ProductPage({
  params,
}: {
  params: Promise<{ productSlug: string }>;
}) {
  const { productSlug } = await params;
  const productCode = productCodeFromSlug(productSlug);
  if (!productCode) notFound();
  return <ProductDetail productCode={productCode} />;
}
