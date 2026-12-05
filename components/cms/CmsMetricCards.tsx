import {
  Activity,
  CircleDollarSign,
  Clock,
  CreditCard,
  MessageSquareText,
  MousePointer2,
  PackageCheck,
  PackageX,
  ReceiptText,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { currency } from "@/lib/cms/client";

const cards: Record<
  string,
  { label: string; icon: LucideIcon; analytics?: boolean }
> = {
  customers: { label: "Registered customers", icon: Users },
  active_products: { label: "Active products", icon: PackageCheck },
  pending_orders: { label: "Pending orders", icon: Clock },
  completed_orders: { label: "Delivered orders", icon: Truck },
  not_completed_orders: { label: "Cancelled orders", icon: PackageX },
  pending_requests: {
    label: "Pending custom requests",
    icon: MessageSquareText,
  },
  pending_payments: {
    label: "Payments awaiting verification",
    icon: CreditCard,
  },
  paid_unsuccessful_orders: {
    label: "Paid cancelled orders · manual resolution",
    icon: CircleDollarSign,
  },
  page_views: {
    label: "Page views · selected dates",
    icon: MousePointer2,
    analytics: true,
  },
  sessions: {
    label: "Approximate unique sessions · selected dates",
    icon: Activity,
    analytics: true,
  },
  verified_gross_receipts: {
    label: "Verified gross receipts (BDT) · selected dates",
    icon: ReceiptText,
    analytics: true,
  },
};

interface CmsMetricCardsProps {
  metrics: Record<string, number>;
  analytics: boolean;
}

export default function CmsMetricCards({
  metrics,
  analytics,
}: CmsMetricCardsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Object.entries(metrics).map(([key, value]) => {
        if (!Object.hasOwn(cards, key)) return null;
        const card = cards[key];
        if (analytics && !card.analytics) return null;
        const Icon = card.icon;
        return (
          <div key={key} className="flex gap-4 rounded-xl border bg-white p-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#eee8f4] text-[#6c4c85]">
              <Icon aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">{card.label}</p>
              <p className="mt-2 text-2xl font-semibold tabular-nums [overflow-wrap:anywhere]">
                {key === "verified_gross_receipts"
                  ? currency.format(value)
                  : value.toLocaleString()}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
