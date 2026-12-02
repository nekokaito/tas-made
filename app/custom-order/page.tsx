import { Send_Flowers } from "next/font/google";
import { redirect } from "next/navigation";
import CustomOrderSection from "@/components/custom-order/CustomOrderSection";
import { customOrderHref, isCustomProductCode } from "@/lib/custom-orders";

const sendFlowers = Send_Flowers({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

interface CustomOrderPageProps {
  searchParams: Promise<{ request?: string | string[] }>;
}

export default async function CustomOrderPage({
  searchParams,
}: CustomOrderPageProps) {
  const { request } = await searchParams;
  if (typeof request === "string" && isCustomProductCode(request))
    redirect(customOrderHref(request));
  return <CustomOrderSection introFontClassName={sendFlowers.className} />;
}
