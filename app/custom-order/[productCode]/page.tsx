import { notFound } from "next/navigation";
import CustomOrderSection from "@/components/custom-order/CustomOrderSection";
import { isCustomProductCode } from "@/lib/custom-orders";

interface CustomRequestPageProps {
  params: Promise<{ productCode: string }>;
}

export default async function CustomRequestPage({
  params,
}: CustomRequestPageProps) {
  const { productCode } = await params;
  if (!isCustomProductCode(productCode)) notFound();

  return <CustomOrderSection requestCode={productCode} />;
}
