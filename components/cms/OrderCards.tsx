import type { ReactNode } from "react";
import OrderCustomer from "@/components/cms/OrderCustomer";
import OrderPayment from "@/components/cms/OrderPayment";
import OrderStatus from "@/components/cms/OrderStatus";
import { display, type CmsRow } from "@/lib/cms/client";

interface OrderCardsProps {
  rows: CmsRow[];
  renderActions: (row: CmsRow) => ReactNode;
}

export default function OrderCards({ rows, renderActions }: OrderCardsProps) {
  return (
    <ul
      aria-label="Orders"
      className="grid min-w-0 gap-4 p-3 sm:grid-cols-2 sm:p-4 md:hidden"
    >
      {rows.map((order) => (
        <li
          key={order.id}
          className="min-w-0 space-y-4 rounded-2xl border bg-white p-4 text-sm shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 className="min-w-0 font-semibold [overflow-wrap:anywhere]">
              {display(order.order_number)}
            </h2>
            <OrderStatus status={order.status} />
          </div>
          <OrderCustomer order={order} />
          <dl className="flex flex-wrap justify-between gap-3 rounded-lg bg-muted/50 p-3">
            <div>
              <dt className="text-xs text-muted-foreground">Total</dt>
              <dd className="mt-1 font-medium">
                {display(order.total_amount, "total_amount")}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Placed</dt>
              <dd className="mt-1">
                {display(order.created_at, "created_at")}
              </dd>
            </div>
            <div className="min-w-0 basis-full">
              <dt className="text-xs text-muted-foreground">Payment</dt>
              <dd className="mt-1">
                <OrderPayment payment={order.payment} />
              </dd>
            </div>
          </dl>
          {renderActions(order)}
        </li>
      ))}
    </ul>
  );
}
