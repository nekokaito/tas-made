import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Bell,
  CircleCheck,
  CircleX,
  Clock3,
  FileText,
  Package,
} from "lucide-react";
import type { Notice } from "@/hooks/useNotifications";
import { customOrderHref } from "@/lib/custom-orders";
import {
  notificationEmptyMotion,
  notificationSweepExit,
} from "@/lib/notification-motion";

interface NotificationListProps {
  items: Notice[];
  onNavigate?: () => void;
  animateRemoval?: boolean;
  emptyMessage?: string;
}

const dateFormat = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function noticeIcon(title: string) {
  switch (title) {
    case "Custom request rejected":
    case "You declined the quote":
    case "Order not completed":
    case "Payment rejected":
      return CircleX;
    case "You accepted the quote":
    case "Order completed":
    case "Payment verified":
      return CircleCheck;
    case "Your custom quote is ready":
      return FileText;
    case "Custom request pending":
    case "Payment pending review":
      return Clock3;
    case "Custom request ordered":
    case "Order placed":
      return Package;
    default:
      return Bell;
  }
}

export default function NotificationList({
  items,
  onNavigate,
  animateRemoval = false,
  emptyMessage,
}: NotificationListProps) {
  const prefersReducedMotion = useReducedMotion();
  const sweep = animateRemoval && !prefersReducedMotion;

  return (
    <ul className="divide-y divide-pink-100">
      <AnimatePresence initial={false}>
        {items.map((item, index) => {
          const Icon = noticeIcon(item.title);
          const request =
            item.title === "Your custom quote is ready" ||
            item.title === "Custom request rejected"
              ? item.customRequest
              : null;
          const productCode = request?.is_product_request
            ? request.referenceProduct?.product_code
            : request?.product_code;
          return (
            <motion.li
              key={item.id}
              exit={sweep ? notificationSweepExit(index) : undefined}
            >
              <div className="flex items-start gap-3 py-3">
                <Icon
                  aria-hidden="true"
                  className="mt-0.5 size-[18px] shrink-0 text-current"
                  strokeWidth={1.6}
                />
                <div className="min-w-0 break-words">
                  <p className="font-semibold">{item.title}</p>
                  {request && (
                    <p className="mt-1 text-sm">
                      {request.title}{" "}
                      <Link
                        href={customOrderHref(request.product_code)}
                        className="font-semibold underline underline-offset-2"
                        onNavigate={onNavigate}
                      >
                        {productCode ? `#${productCode}` : "View request"}
                      </Link>
                    </p>
                  )}
                  <p className="mt-1 text-sm">{item.message}</p>
                  <p className="mt-1 text-xs text-stone-600">
                    <time dateTime={item.created_at}>
                      {dateFormat.format(new Date(item.created_at))}
                    </time>
                    {!item.is_read && " · Unread"}
                  </p>
                </div>
              </div>
            </motion.li>
          );
        })}
        {items.length === 0 && emptyMessage && (
          <motion.li
            key="empty"
            className="overflow-hidden"
            {...(sweep ? notificationEmptyMotion : {})}
          >
            <p role="status" className="py-3 text-sm">
              {emptyMessage}
            </p>
          </motion.li>
        )}
      </AnimatePresence>
    </ul>
  );
}
