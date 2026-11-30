import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireCustomer } from "@/lib/auth/customer";
import { AuthError } from "@/lib/auth/http";

export const metadata: Metadata = {
  title: "My orders | Tas Made",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;
const statuses: Record<string, { title: string; description: string }> = {
  pending: {
    title: "Pending",
    description: "Your order is awaiting completion.",
  },
  completed: {
    title: "Completed",
    description: "Your order has been marked completed by the store.",
  },
  not_completed: {
    title: "Not completed",
    description: "The store could not complete your order.",
  },
};

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const session = await requireCustomer().catch((error: unknown) => {
    if (error instanceof AuthError && error.status === 401) redirect("/login");
    if (error instanceof AuthError) return { error: error.message };
    throw error;
  });
  const { page: requestedPage } = await searchParams;
  const parsedPage = Number(requestedPage ?? 1);
  const page =
    Number.isSafeInteger(parsedPage) && parsedPage > 0 && parsedPage <= 100_000
      ? parsedPage
      : 1;
  const result =
    "error" in session
      ? null
      : await session.supabase
          .from("orders")
          .select(
            "id,order_number,total_amount,status,status_reason,created_at,updated_at",
          )
          .eq("user_id", session.customer.id)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const error =
    "error" in session
      ? session.error
      : result?.error
        ? "We couldn't load your orders. Please try again."
        : null;
  const orders = result?.data?.slice(0, PAGE_SIZE) ?? [];
  const hasMore = (result?.data?.length ?? 0) > PAGE_SIZE;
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
      <Link href="/profile" className="back-button">
        <ArrowLeft aria-hidden="true" />
        Back to profile
      </Link>
      <h1 className="loubag-font mt-6 text-3xl sm:text-5xl">My orders</h1>
      <section aria-labelledby="order-tracking" className="mt-8">
        <h2 id="order-tracking" className="loubag-font text-2xl">
          Order tracking
        </h2>
        <p className="mt-3 text-sm leading-7 text-[#95778c]">
          Check the latest status of your purchase orders.
        </p>
        {error ? (
          <div role="alert" className="mt-6 rounded-3xl bg-white/80 p-6">
            <p>{error}</p>
            <Link
              href="/orders"
              className="mt-3 inline-block text-sm underline"
            >
              Try again
            </Link>
          </div>
        ) : orders.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-[#e8dce5] bg-white/80 p-6">
            <p>{page === 1 ? "No orders yet." : "No orders on this page."}</p>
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
                  <p className="mt-3 text-xs text-[#95778c]">
                    Last updated {date.format(new Date(order.updated_at))}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
        {!error && (page > 1 || hasMore) && (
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
