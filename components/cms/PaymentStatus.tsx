import { display, label } from "@/lib/cms/client";
import type { Json } from "@/types/database";

interface PaymentStatusProps {
  status: Json | undefined;
}

const colors = {
  verified: "border-green-200 bg-green-50 text-green-800",
  rejected: "border-red-200 bg-red-50 text-red-800",
  pending: "border-yellow-200 bg-yellow-50 text-yellow-800",
};

export default function PaymentStatus({ status }: PaymentStatusProps) {
  const color =
    status === "verified" || status === "rejected" || status === "pending"
      ? colors[status]
      : "border-slate-200 bg-slate-50 text-slate-700";
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${color}`}
    >
      {label(display(status, "status"))}
    </span>
  );
}
