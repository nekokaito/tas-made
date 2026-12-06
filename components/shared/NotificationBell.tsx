"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { Bell, Trash2 } from "lucide-react";
import * as Popover from "@radix-ui/react-popover";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import { useNotifications } from "@/hooks/useNotifications";
import { authRequest } from "@/lib/auth/client";
import { playSoundEffect } from "@/lib/sound-effects";
import NotificationList from "@/components/shared/NotificationList";
import NavbarTooltip from "@/components/shared/NavbarTooltip";

export default function NotificationBell() {
  const session = useCustomerSession();
  const customerId = session.data?.customer.id;
  const query = useNotifications(customerId, "unread");
  const cache = useQueryClient();
  const [open, setOpen] = useState(false);
  const clearButton = useRef<HTMLButtonElement>(null);
  const historyLink = useRef<HTMLAnchorElement>(null);
  const clear = useMutation({
    mutationFn: (input: { customerId: string; through: string }) =>
      authRequest("notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      }),
    onSuccess: (_data, input) => {
      void playSoundEffect("clear");
      if (document.activeElement === clearButton.current) {
        historyLink.current?.focus();
      }
      return cache.invalidateQueries({
        queryKey: ["customer", "notifications", input.customerId],
      });
    },
  });
  const count = query.data?.count ?? 0;
  const newest = query.data?.items[0];
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <NavbarTooltip label="Notifications">
        <Popover.Trigger asChild>
          <button
            aria-label={`Notifications, ${count} unread`}
            className="relative block"
          >
            <Bell className="h-6 w-6" />
            {count > 0 && (
              <span
                aria-hidden="true"
                className="absolute -right-3 -top-3 flex min-w-5 h-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-bold text-primary-foreground"
              >
                {count}
              </span>
            )}
          </button>
        </Popover.Trigger>
      </NavbarTooltip>
      <Popover.Portal>
        <Popover.Content
          aria-label="Notifications"
          align="end"
          sideOffset={12}
          collisionPadding={12}
          className="z-50 max-h-[70dvh] w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl border border-pink-100 bg-white p-4 text-[#61364e] shadow-lg"
        >
          <h2 className="loubag-font text-xl">Notifications</h2>
          {session.error || query.error ? (
            <p role="alert">
              Could not load notifications.{" "}
              <button
                className="underline"
                onClick={() =>
                  void (session.error ? session.refetch() : query.refetch())
                }
              >
                Retry
              </button>
            </p>
          ) : session.isPending ? (
            <p>Loading…</p>
          ) : !customerId ? (
            <Link href="/login" onClick={() => setOpen(false)}>
              Sign in to view notifications
            </Link>
          ) : query.isPending ? (
            <p>Loading…</p>
          ) : (
            <>
              <NotificationList
                items={query.data.items}
                animateRemoval
                emptyMessage="No unread notifications."
                onNavigate={() => setOpen(false)}
              />
              {clear.isError && <p role="alert">{clear.error.message}</p>}
              <div className="flex min-h-11 items-center justify-between gap-2 border-t border-pink-100 pt-2">
                <Link
                  ref={historyLink}
                  className="text-sm font-semibold hover:underline"
                  href="/profile#notifications"
                  onClick={() => setOpen(false)}
                >
                  View notification history
                </Link>
                {(newest || clear.isPending) && (
                  <button
                    ref={clearButton}
                    type="button"
                    title="Clear notifications"
                    aria-label="Clear notifications"
                    aria-disabled={clear.isPending}
                    aria-busy={clear.isPending}
                    data-sound-effect="clear-notifications"
                    className="grid size-11 shrink-0 place-items-center rounded-full text-current transition-colors hover:bg-pink-50 focus-visible:outline-2 focus-visible:outline-offset-2 aria-disabled:opacity-50"
                    onClick={() => {
                      if (newest && !clear.isPending) {
                        clear.mutate({
                          customerId,
                          through: newest.created_at,
                        });
                      }
                    }}
                  >
                    <Trash2 aria-hidden="true" className="size-[18px]" />
                  </button>
                )}
              </div>
            </>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
