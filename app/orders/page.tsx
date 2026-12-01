import type { Metadata } from "next";
import OrderTracking from "@/components/orders/OrderTracking";
import { getCustomerOrders } from "@/lib/customer-orders";

export const metadata: Metadata = {
  title: "My orders | Tas Made",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

interface OrdersPageProps {
  searchParams: Promise<{ page?: string }>;
}
export default async function OrdersPage({ searchParams }: OrdersPageProps) {
  const { page } = await searchParams;
  return <OrderTracking result={await getCustomerOrders(page)} />;
}
