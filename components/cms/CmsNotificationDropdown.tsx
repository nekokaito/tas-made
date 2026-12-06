"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bell, Trash2 } from "lucide-react";
import CmsUnreadBadge from "@/components/cms/CmsUnreadBadge";
import { Button } from "@/components/ui/button";
import {
  useCmsNotificationInbox,
  useMarkCmsNotificationRead,
} from "@/hooks/useCmsNotifications";
import { cmsNotificationHref } from "@/lib/cms/notifications";
import {
  notificationEmptyMotion,
  notificationSweepExit,
} from "@/lib/notification-motion";
import { playSoundEffect } from "@/lib/sound-effects";

interface CmsNotificationDropdownProps {
  count?: number;
}

export default function CmsNotificationDropdown({
  count,
}: CmsNotificationDropdownProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const inbox = useCmsNotificationInbox(1, open, "unread");
  const markRead = useMarkCmsNotificationRead();
  const clearButton = useRef<HTMLButtonElement>(null);
  const historyLink = useRef<HTMLAnchorElement>(null);
  const sweep = !useReducedMotion();
  const recent = inbox.data?.rows.slice(0, 5);
  const newest = recent?.[0];
  const clearing = markRead.isPending && markRead.variables?.by === "all";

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
            {recent && (
              <ul className="divide-y">
                <AnimatePresence initial={false}>
                  {recent.map((notice, index) => {
                    const href = cmsNotificationHref(notice);
                    return (
                      <motion.li
                        key={notice.id}
                        exit={sweep ? notificationSweepExit(index) : undefined}
                      >
                        <button
                          type="button"
                          className="block w-full bg-[#f4eef9] px-4 py-3 text-left text-sm [overflow-wrap:anywhere] hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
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
                          <span className="block font-medium">
                            {notice.title}
                            <span className="ml-2 text-xs text-[#6c4c85]">
                              Unread
                            </span>
                          </span>
                          <span className="mt-0.5 line-clamp-2 text-muted-foreground">
                            {notice.message}
                          </span>
                        </button>
                      </motion.li>
                    );
                  })}
                  {recent.length === 0 && !inbox.isError && (
                    <motion.li
                      key="empty"
                      className="overflow-hidden"
                      {...(sweep ? notificationEmptyMotion : {})}
                    >
                      <p
                        role="status"
                        className="p-4 text-sm text-muted-foreground"
                      >
                        No unread notifications.
                      </p>
                    </motion.li>
                  )}
                </AnimatePresence>
              </ul>
            )}
          </div>
          <div className="flex min-h-[3.75rem] items-center justify-between gap-2 border-t p-2">
            <Popover.Close asChild>
              <Button asChild variant="ghost">
                <Link ref={historyLink} href="/cms/notifications">
                  View all notifications
                </Link>
              </Button>
            </Popover.Close>
            {(newest || clearing) && (
              <Button
                ref={clearButton}
                type="button"
                variant="ghost"
                size="icon"
                title="Clear notifications"
                aria-label="Clear notifications"
                aria-disabled={markRead.isPending}
                aria-busy={clearing}
                className="size-11 shrink-0 rounded-full aria-disabled:opacity-50"
                onClick={() => {
                  if (!newest || markRead.isPending) return;
                  markRead.mutate(
                    { by: "all", through: newest.created_at },
                    {
                      onSuccess: () => {
                        void playSoundEffect("clear");
                        if (document.activeElement === clearButton.current) {
                          historyLink.current?.focus();
                        }
                      },
                    },
                  );
                }}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
