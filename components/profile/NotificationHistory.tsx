"use client";
import { useState } from "react";
import { History } from "lucide-react";
import { useNotifications } from "@/hooks/useNotifications";
import NotificationList from "@/components/shared/NotificationList";

interface NotificationHistoryProps {
  customerId: string;
}
export default function NotificationHistory({
  customerId,
}: NotificationHistoryProps) {
  const [page, setPage] = useState(1);
  const query = useNotifications(customerId, "history", page);
  return (
    <section
      id="notifications"
      aria-labelledby="notification-history"
      className="mt-5 scroll-mt-20 rounded-[2rem] border border-[#e8dce5] bg-white/80 p-6 sm:p-9"
    >
      <h2
        id="notification-history"
        className="loubag-font flex items-center gap-2.5 text-2xl mb-7"
      >
        <History
          aria-hidden="true"
          className="size-5 shrink-0 text-current"
          strokeWidth={1.6}
        />
        Notifications
      </h2>
      {query.isError ? (
        <p role="alert">
          {query.error.message}{" "}
          <button className="underline" onClick={() => void query.refetch()}>
            Retry
          </button>
        </p>
      ) : query.isPending ? (
        <p>Loading notifications…</p>
      ) : query.data.items.length ? (
        <NotificationList items={query.data.items} />
      ) : (
        <p className="mt-3 text-sm">No notifications yet.</p>
      )}
      {(page > 1 || query.data?.hasMore) && (
        <nav
          aria-label="Notification history pages"
          className="mt-4 flex items-center gap-4 text-sm"
        >
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span>Page {page}</span>
          <button
            disabled={!query.data?.hasMore}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </section>
  );
}
