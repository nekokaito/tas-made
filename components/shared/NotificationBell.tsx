"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import * as Popover from "@radix-ui/react-popover";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import { useNotifications } from "@/hooks/useNotifications";
import { authRequest } from "@/lib/auth/client";
import { createClient } from "@/lib/supabase/client";
import NotificationList from "@/components/shared/NotificationList";
import NavbarTooltip from "@/components/shared/NavbarTooltip";

export default function NotificationBell() {
  const session = useCustomerSession();
  const customerId = session.data?.customer.id;
  const query = useNotifications(customerId, "unread");
  const cache = useQueryClient();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!customerId) return;
    const client = createClient();
    const channel = client
      .channel(`notifications-${customerId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${customerId}`,
        },
        () => {
          void cache.invalidateQueries({
            queryKey: ["customer", "notifications", customerId],
          });
        },
      )
      .subscribe();
    return () => {
      void client.removeChannel(channel);
    };
  }, [cache, customerId]);
  const clear = useMutation({
    mutationFn: (input: { customerId: string; through: string }) =>
      authRequest("notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      }),
    onSuccess: (_data, input) =>
      cache.invalidateQueries({
        queryKey: ["customer", "notifications", input.customerId],
      }),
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
              {count ? (
                <NotificationList
                  items={query.data.items}
                  onNavigate={() => setOpen(false)}
                />
              ) : (
                <p className="py-3 text-sm">No unread notifications.</p>
              )}
              {newest && (
                <button
                  className="my-2 block text-sm underline"
                  disabled={clear.isPending}
                  onClick={() =>
                    clear.mutate({ customerId, through: newest.created_at })
                  }
                >
                  {clear.isPending ? "Clearing…" : "Clear notifications"}
                </button>
              )}
              {clear.isError && <p role="alert">{clear.error.message}</p>}
              <Link
                className="block border-t pt-3 text-sm font-semibold"
                href="/profile#notifications"
                onClick={() => setOpen(false)}
              >
                View notification history
              </Link>
            </>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
