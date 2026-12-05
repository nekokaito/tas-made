"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Bell } from "lucide-react";
import CmsUnreadBadge from "@/components/cms/CmsUnreadBadge";
import { Button } from "@/components/ui/button";
import {
  useCmsNotificationInbox,
  useMarkCmsNotificationRead,
} from "@/hooks/useCmsNotifications";
import { cmsNotificationHref } from "@/lib/cms/notifications";

interface CmsNotificationDropdownProps {
  count?: number;
}

export default function CmsNotificationDropdown({
  count,
}: CmsNotificationDropdownProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const inbox = useCmsNotificationInbox(1, open);
  const markRead = useMarkCmsNotificationRead();
  const recent = inbox.data?.rows.slice(0, 5);

  return (
    <Popover.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen && markRead.isError) markRead.reset();
        setOpen(nextOpen);
      }}
    >
      <Popover.Trigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="relative ml-auto shrink-0 rounded-full"
          aria-label={
            count ? `Notifications, ${count} unread` : "Notifications"
          }
        >
          <Bell aria-hidden="true" />
          <span aria-hidden="true" className="absolute -top-1 -right-1 grid">
            <CmsUnreadBadge count={count} />
          </span>
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          aria-label="CMS notifications"
          className="z-50 flex max-h-[var(--radix-popover-content-available-height)] w-[min(22rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-xl border bg-white text-[#292336] shadow-lg"
        >
          <h2 className="border-b px-4 py-3 text-sm font-semibold">
            Notifications
          </h2>
          <div className="min-h-0 overflow-y-auto">
            {inbox.isPending && (
              <p role="status" className="p-4 text-sm text-muted-foreground">
                Loading notifications…
              </p>
            )}
            {inbox.isError && (
              <div className="flex items-center justify-between gap-2 p-4">
                <p role="alert" className="text-sm text-red-700">
                  Could not load notifications.
                </p>
                <Button variant="outline" onClick={() => void inbox.refetch()}>
                  Retry
                </Button>
              </div>
            )}
            {markRead.isError && (
              <p role="alert" className="px-4 py-2 text-sm text-red-700">
                {markRead.error.message}
              </p>
            )}
            {recent?.length === 0 && !inbox.isError && (
              <p className="p-4 text-sm text-muted-foreground">
                No notifications yet.
              </p>
            )}
            {!!recent?.length && (
              <ul className="divide-y">
                {recent.map((notice) => {
                  const href = cmsNotificationHref(notice);
                  const rowClass =
                    "block w-full px-4 py-3 text-left text-sm [overflow-wrap:anywhere]";
                  const interactiveClass = `${rowClass} hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring`;
                  const details = (
                    <>
                      <span className="block font-medium">
                        {notice.title}
                        {!notice.is_read && (
                          <span className="ml-2 text-xs text-[#6c4c85]">
                            Unread
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 line-clamp-2 text-muted-foreground">
                        {notice.message}
                      </span>
                    </>
                  );

                  return (
                    <li key={notice.id}>
                      {!notice.is_read ? (
                        <button
                          type="button"
                          className={`${interactiveClass} bg-[#f4eef9] disabled:opacity-60`}
                          disabled={markRead.isPending}
                          onClick={() =>
                            markRead.mutate(
                              { by: "id", id: notice.id },
                              {
                                onSuccess: () => {
                                  if (href) {
                                    setOpen(false);
                                    router.push(href);
                                  }
                                },
                              },
                            )
                          }
                        >
                          {details}
                        </button>
                      ) : href ? (
                        <Popover.Close asChild>
                          <Link href={href} className={interactiveClass}>
                            {details}
                          </Link>
                        </Popover.Close>
                      ) : (
                        <div className={rowClass}>{details}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div className="border-t p-2">
            <Popover.Close asChild>
              <Button asChild variant="ghost" className="w-full">
                <Link href="/cms/notifications">View all notifications</Link>
              </Button>
            </Popover.Close>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
