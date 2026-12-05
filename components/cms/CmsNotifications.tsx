"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useContext, useState } from "react";
import { ArrowUpRight, Bell } from "lucide-react";
import CmsPageTitle from "@/components/cms/CmsPageTitle";
import CmsUnreadBadge from "@/components/cms/CmsUnreadBadge";
import SiteLoader from "@/components/shared/site-loader";
import { Button } from "@/components/ui/button";
import {
  CmsAdminId,
  useCmsNotificationInbox,
  useCmsNotificationSummary,
  useMarkCmsNotificationRead,
} from "@/hooks/useCmsNotifications";
import { display } from "@/lib/cms/client";
import { cmsNotificationHref } from "@/lib/cms/notifications";

export default function CmsNotifications() {
  const router = useRouter();
  const adminId = useContext(CmsAdminId);
  const [page, setPage] = useState(1);
  const summary = useCmsNotificationSummary(adminId);
  const inbox = useCmsNotificationInbox(page);
  const markRead = useMarkCmsNotificationRead();
  const newest = summary.data?.newest;
  const total = inbox.data?.total ?? 0;
  const pageSize = inbox.data?.pageSize ?? 20;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section
      aria-labelledby="cms-inbox-heading"
      className="mx-auto max-w-4xl space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <CmsPageTitle section="notifications" id="cms-inbox-heading" />
          {summary.data && (
            <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
              {summary.data.counts.notifications ? (
                <>
                  <CmsUnreadBadge count={summary.data.counts.notifications} />
                  <span aria-hidden="true">Unread</span>
                </>
              ) : (
                "No unread notifications"
              )}
            </p>
          )}
        </div>
        <Button
          variant="outline"
          disabled={
            !newest || !summary.data?.counts.notifications || markRead.isPending
          }
          onClick={() =>
            newest && markRead.mutate({ by: "all", through: newest.created_at })
          }
        >
          Mark all as read
        </Button>
      </div>
      {markRead.isError && (
        <p role="alert" className="text-sm text-red-700">
          {markRead.error.message}
        </p>
      )}
      {inbox.isPending && <SiteLoader label="Loading CMS notifications…" />}
      {(inbox.isError || summary.isError) && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-xl border bg-white p-4"
        >
          <p className="text-sm">
            Could not load {inbox.isError ? "notifications" : "unread counts"}.
          </p>
          <Button
            variant="outline"
            onClick={() => {
              if (inbox.isError) void inbox.refetch();
              if (summary.isError) void summary.refetch();
            }}
          >
            Retry
          </Button>
        </div>
      )}
      {inbox.data?.rows.length === 0 && (
        <div className="flex items-center gap-3 rounded-xl border bg-white px-5 py-8 text-sm text-muted-foreground">
          <Bell aria-hidden="true" className="size-5" />
          No notifications yet.
        </div>
      )}
      {!!inbox.data?.rows.length && (
        <ul className="divide-y overflow-hidden rounded-xl border bg-white">
          {inbox.data.rows.map((notice) => {
            const href = cmsNotificationHref(notice);
            return (
              <li
                key={notice.id}
                className={`flex flex-wrap items-start gap-x-4 gap-y-3 px-4 py-4 sm:px-6 ${notice.is_read ? "" : "bg-[#f4eef9]"}`}
              >
                <div className="min-w-0 flex-1 basis-56">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <h2 className="font-medium [overflow-wrap:anywhere]">
                      {notice.title}
                    </h2>
                    {!notice.is_read && (
                      <span className="rounded-full bg-[#e7d9f1] px-2 py-0.5 text-xs font-medium text-[#533369]">
                        Unread
                      </span>
                    )}
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-[#514960] [overflow-wrap:anywhere]">
                    {notice.message}
                  </p>
                  <time
                    dateTime={notice.created_at}
                    className="mt-2 block text-xs text-muted-foreground"
                  >
                    {display(notice.created_at, "created_at")}
                  </time>
                </div>
                {!notice.is_read && (
                  <Button
                    variant="outline"
                    disabled={markRead.isPending}
                    onClick={() =>
                      markRead.mutate(
                        { by: "id", id: notice.id },
                        {
                          onSuccess: () => {
                            if (href) router.push(href);
                          },
                        },
                      )
                    }
                  >
                    {href ? (
                      <>
                        Open <ArrowUpRight aria-hidden="true" />
                      </>
                    ) : (
                      "Mark as read"
                    )}
                  </Button>
                )}
                {notice.is_read && href && (
                  <Button variant="ghost" asChild>
                    <Link href={href}>
                      Open <ArrowUpRight aria-hidden="true" />
                    </Link>
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {pageCount > 1 && (
        <nav
          aria-label="Notification pages"
          className="flex flex-wrap items-center justify-between gap-3 text-sm"
        >
          <Button
            variant="outline"
            disabled={page === 1 || inbox.isPlaceholderData}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <span>
            Page {page} of {pageCount}
          </span>
          <Button
            variant="outline"
            disabled={page >= pageCount || inbox.isPlaceholderData}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </nav>
      )}
    </section>
  );
}
