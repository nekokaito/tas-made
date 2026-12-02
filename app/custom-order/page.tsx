import { redirect } from "next/navigation";
import CustomOrderSection from "@/components/custom-order/CustomOrderSection";
import { customOrderHref, isCustomProductCode } from "@/lib/custom-orders";

interface CustomOrderPageProps {
  searchParams: Promise<{ request?: string | string[] }>;
}

export default async function CustomOrderPage({
  searchParams,
}: CustomOrderPageProps) {
  const { request } = await searchParams;
  if (typeof request === "string" && isCustomProductCode(request))
    redirect(customOrderHref(request));
  return <CustomOrderSection />;
}
