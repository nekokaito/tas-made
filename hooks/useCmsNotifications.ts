"use client";

import { createContext, useContext, useEffect, useRef } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { cmsApi } from "@/lib/cms/client";
import {
  cmsNotificationSection,
  type CmsNotification,
  type CmsNotificationPage,
  type CmsNotificationSummary,
  type NotificationQueue,
} from "@/lib/cms/notifications";
import {
  playSoundEffect,
  preloadSoundEffects,
  unlockSoundEffects,
} from "@/lib/sound-effects";
import { createClient } from "@/lib/supabase/client";

export const CmsAdminId = createContext("");

export function useCmsNotificationInbox(
  page: number,
  enabled = true,
  view: "inbox" | "unread" = "inbox",
) {
  const adminId = useContext(CmsAdminId);
  return useQuery({
    queryKey: ["cms", "notifications", adminId, view, page],
    queryFn: ({ signal }) =>
      cmsApi<CmsNotificationPage>(
        `notifications?page=${page}${view === "unread" ? "&view=unread" : ""}`,
        { signal },
      ),
    enabled,
    placeholderData: keepPreviousData,
    refetchInterval: 20_000,
  });
}

export function useCmsNotificationSummary(adminId: string) {
  return useQuery({
    queryKey: ["cms", "notifications", adminId, "summary"],
    queryFn: ({ signal }) =>
      cmsApi<CmsNotificationSummary>("notifications?view=summary", { signal }),
    refetchInterval: 20_000,
    refetchIntervalInBackground: true,
  });
}

export function useCmsNotificationUpdates(
  adminId: string,
  summary?: CmsNotificationSummary,
) {
  const cache = useQueryClient();
  const previous = useRef<{ adminId: string; id: string | null } | undefined>(
    undefined,
  );
  const newest = summary?.newest;

  useEffect(() => {
    if (newest === undefined) return;
    const id = newest?.id ?? null;
    if (
      previous.current?.adminId === adminId &&
      previous.current.id !== id &&
      newest &&
      !newest.is_read
    ) {
      void playSoundEffect("notification");
    }
    previous.current = { adminId, id };
  }, [adminId, newest]);

  useEffect(() => {
    const client = createClient("cms");
    const refresh = () => {
      void cache.invalidateQueries({
        queryKey: ["cms", "notifications", adminId],
      });
    };
    const channel = client
      .channel(`cms-notifications-${adminId}`)
      .on<CmsNotification>(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "cms_notifications",
          filter: `admin_id=eq.${adminId}`,
        },
        (change) => {
          if (change.eventType === "INSERT") {
            const queue = cmsNotificationSection(change.new.kind);
            if (queue)
              void cache.invalidateQueries({ queryKey: ["cms", queue] });
          }
          refresh();
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") refresh();
      });

    const unlock = (event: Event) => {
      if (event.isTrusted) unlockSoundEffects();
    };
    document.addEventListener("click", unlock, true);
    document.addEventListener("keydown", unlock, true);
    preloadSoundEffects(["notification", "clear"]);
    return () => {
      document.removeEventListener("click", unlock, true);
      document.removeEventListener("keydown", unlock, true);
      void client.removeChannel(channel);
    };
  }, [adminId, cache]);
}

type MarkNotificationRead =
  | { by: "id"; id: string }
  | { by: "all"; through: string }
  | { by: "record"; id: string; queue: NotificationQueue };

export function useMarkCmsNotificationRead() {
  const adminId = useContext(CmsAdminId);
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (input: MarkNotificationRead) =>
      cmsApi("notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...input, adminId }),
      }),
    onSuccess: () =>
      cache.invalidateQueries({ queryKey: ["cms", "notifications", adminId] }),
  });
}
