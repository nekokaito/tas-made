import { playSoundEffect } from "@/lib/sound-effects";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

type CustomerNotification = Database["public"]["Tables"]["notifications"]["Row"];

export function subscribeToCustomerNotifications(
  customerId: string,
  refresh: () => void,
) {
  const client = createClient();
  const announced = new Set<string>();
  let active = true;
  const channel = client
    .channel(`notifications-${customerId}`)
    .on<CustomerNotification>(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${customerId}`,
      },
      (change) => {
        if (!active) return;
        refresh();

        if (change.eventType !== "INSERT") return;
        const notice = change.new;
        if (
          notice.user_id !== customerId ||
          notice.is_read ||
          announced.has(notice.id)
        ) {
          return;
        }
        announced.add(notice.id);
        void playSoundEffect("notification");
      },
    )
    .subscribe();

  return () => {
    active = false;
    void client.removeChannel(channel);
  };
}
