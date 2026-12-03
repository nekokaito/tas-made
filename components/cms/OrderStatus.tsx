import { orderStatusLabel } from "@/lib/cms/client";
import type { Json } from "@/types/database";

interface OrderStatusProps {
  status: Json | undefined;
}

export default function OrderStatus({ status }: OrderStatusProps) {
  const color =
    status === "completed"
      ? "border-green-200 bg-green-50 text-green-800"
      : status === "not_completed"
        ? "border-red-200 bg-red-50 text-red-800"
        : "border-yellow-200 bg-yellow-50 text-yellow-800";
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${color}`}
    >
      {orderStatusLabel(status)}
    </span>
  );
}
