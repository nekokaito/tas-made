import { notFound } from "next/navigation";
import ProductDetail from "@/components/products/product-detail";
import { productCodeFromSlug } from "@/lib/product-url";

interface ProductPageProps {
  params: Promise<{ productSlug: string }>;
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { productSlug } = await params;
  const productCode = productCodeFromSlug(productSlug);
  if (!productCode) notFound();
  return <ProductDetail productCode={productCode} />;
}
