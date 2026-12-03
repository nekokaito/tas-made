import type { ReactNode } from "react";
import PaymentOrderLink from "@/components/cms/PaymentOrderLink";
import PaymentSender from "@/components/cms/PaymentSender";
import PaymentStatus from "@/components/cms/PaymentStatus";
import { display, label, type CmsRow } from "@/lib/cms/client";

interface PaymentCardsProps {
  rows: CmsRow[];
  renderActions: (row: CmsRow) => ReactNode;
}

const paymentFields = [
  "provider",
  "transaction_id",
  "amount",
  "created_at",
] as const;

export default function PaymentCards({
  rows,
  renderActions,
}: PaymentCardsProps) {
  return (
    <ul
      aria-label="Payments"
      className="grid min-w-0 gap-4 p-3 sm:grid-cols-2 sm:p-4 md:hidden"
    >
      {rows.map((payment) => (
        <li
          key={payment.id}
          className="min-w-0 space-y-4 rounded-2xl border bg-white p-4 text-sm shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Order number</p>
              <PaymentOrderLink orderNumber={payment.order_number} />
            </div>
            <PaymentStatus status={payment.status} />
          </div>
          <dl className="grid min-w-0 gap-3 rounded-lg bg-muted/50 p-3">
            <div>
              <dt className="mb-1 text-xs text-muted-foreground">Sent by</dt>
              <dd>
                <PaymentSender payment={payment} />
              </dd>
            </div>
            {paymentFields.map((field) => (
              <div key={field} className="min-w-0">
                <dt className="text-xs text-muted-foreground">
                  {label(field)}
                </dt>
                <dd className="mt-1 [overflow-wrap:anywhere]">
                  {display(payment[field], field)}
                </dd>
              </div>
            ))}
          </dl>
          {renderActions(payment)}
        </li>
      ))}
    </ul>
  );
}
