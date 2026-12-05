import Link from "next/link";
import type { Json } from "@/types/database";

interface OrderPaymentProps {
  payment: Json | undefined;
}

export default function OrderPayment({ payment }: OrderPaymentProps) {
  if (!payment || typeof payment !== "object" || Array.isArray(payment))
    return <span className="text-muted-foreground">Not paid</span>;

  const status =
    payment.status === "verified"
      ? "Paid"
      : payment.status === "pending"
        ? "Awaiting verification"
        : "Not paid (rejected)";

  return (
    <div className="space-y-1">
      <p>{status}</p>
      {typeof payment.transaction_id === "string" && (
        <p className="break-all font-mono text-xs text-muted-foreground">
          {payment.transaction_id}
        </p>
      )}
      {typeof payment.id === "string" && (
        <Link
          href={{ pathname: "/cms/payments", query: { record: payment.id } }}
          aria-label={
            typeof payment.transaction_id === "string"
              ? `Open payment ${payment.transaction_id}`
              : "Open payment"
          }
          className="inline-block font-medium text-[#69457d] underline decoration-[#b794c9] underline-offset-4 hover:decoration-current focus-visible:rounded-sm"
        >
          Open
        </Link>
      )}
    </div>
  );
}
