import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import DownloadReceiptButton from "@/components/orders/DownloadReceiptButton";
import { statuses } from "@/components/orders/data";
import { receiptVerificationMessage } from "@/lib/cms/order-receipt";
import { orderTrackingPath } from "@/lib/order-tracking-path";
import type { getCustomerOrders } from "@/lib/customer-orders";
interface OrderTrackingProps {
  result: Awaited<ReturnType<typeof getCustomerOrders>>;
}
export default function OrderTracking({ result }: OrderTrackingProps) {
  const { page, selectedOrder, orders, error, hasMore, receiptError } = result;
  const date = new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeZone: "Asia/Dhaka",
  });
  const price = new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
  });

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 pb-32 text-[#61364e] sm:px-8 sm:py-16">
      <Link
        href={selectedOrder ? "/orders" : "/profile"}
        className="back-button"
      >
        <ArrowLeft aria-hidden="true" />
        {selectedOrder ? "Back to all orders" : "Back to profile"}
      </Link>
      <h1 className="loubag-font mt-6 text-3xl sm:text-5xl">My orders</h1>
      <section aria-labelledby="order-tracking" className="mt-8">
        <h2 id="order-tracking" className="loubag-font text-2xl">
          Order tracking
        </h2>
        <p className="mt-3 text-sm leading-7 text-[#95778c]">
          Check the latest status of your purchase orders.
        </p>
        {receiptError && (
          <p role="alert" className="mt-3 text-sm">
            Receipt availability is temporarily unavailable.
          </p>
        )}
        {error ? (
          <div role="alert" className="mt-6 rounded-3xl bg-white/80 p-6">
            <p>{error}</p>
            <Link
              href={orderTrackingPath(selectedOrder)}
              className="mt-3 inline-block text-sm underline"
            >
              Try again
            </Link>
          </div>
        ) : orders.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-[#e8dce5] bg-white/80 p-6">
            <p>
              {selectedOrder
                ? "Order not found."
                : page === 1
                  ? "No orders yet."
                  : "No orders on this page."}
            </p>
            <Link
              href="/products"
              className="mt-3 inline-block text-sm underline"
            >
              Explore the shop
            </Link>
          </div>
        ) : (
          <ul className="mt-6 space-y-4">
            {orders.map((order) => {
              const status = statuses[order.status] ?? {
                title: "Status unavailable",
                description: "Please contact the store for an update.",
              };
              return (
                <li
                  key={order.id}
                  className="rounded-3xl border border-[#e8dce5] bg-white/80 p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h3 className="break-all font-semibold">
                      {order.order_number}
                    </h3>
                    <span className="rounded-full bg-[#eee4f3] px-3 py-1 text-xs">
                      {status.title}
                    </span>
                  </div>
                  <p className="mt-3 text-xs text-[#95778c]">
                    Placed {date.format(new Date(order.created_at))}
                  </p>
                  <p className="mt-3 font-semibold">
                    {price.format(order.total_amount)}
                  </p>
                  <p className="mt-4 text-sm leading-7">{status.description}</p>
                  {order.status === "not_completed" && order.status_reason && (
                    <p className="mt-2 break-words text-sm leading-7">
                      Reason: {order.status_reason}
                    </p>
                  )}
                  {selectedOrder &&
                    !receiptError &&
                    !order.receiptAvailable &&
                    order.status === "pending" && (
                      <p className="mt-2 text-sm leading-7">
                        {receiptVerificationMessage}
                      </p>
                    )}
                  <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
                    <p className="text-xs text-[#95778c]">
                      Last updated {date.format(new Date(order.updated_at))}
                    </p>
                    {order.receiptAvailable && (
                      <div className="ml-auto max-w-full text-right">
                        <DownloadReceiptButton
                          orderId={order.id}
                          scope="customer"
                        />
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {!selectedOrder && !error && (page > 1 || hasMore) && (
          <nav
            aria-label="Order pages"
            className="mt-6 flex items-center gap-5 text-sm"
          >
            {page > 1 && (
              <Link href={`/orders?page=${page - 1}`} className="underline">
                Previous
              </Link>
            )}
            <span>Page {page}</span>
            {hasMore && (
              <Link href={`/orders?page=${page + 1}`} className="underline">
                Next
              </Link>
            )}
          </nav>
        )}
      </section>
    </main>
  );
}
