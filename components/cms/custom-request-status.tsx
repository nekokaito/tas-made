import type { Json } from "@/types/database";
import { display } from "@/lib/cms/client";

export function CustomRequestStatus({ status }: { status: Json | undefined }) {
  const color =
    status === "rejected"
      ? "border-red-200 bg-red-50 text-red-800"
      : status === "accepted"
        ? "border-green-200 bg-green-50 text-green-800"
        : status === "pending"
          ? "border-yellow-200 bg-yellow-50 text-yellow-800"
          : "border-slate-200 bg-slate-50 text-slate-700";
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${color}`}
    >
      {display(status, "status")}
    </span>
  );
}
