"use client";

import { useContext } from "react";
import { useQuery } from "@tanstack/react-query";
import { Radio } from "lucide-react";
import { CmsAdminId } from "@/hooks/useCmsNotifications";
import { createClient } from "@/lib/supabase/client";

export default function CmsLiveVisitorCount() {
  const adminId = useContext(CmsAdminId);
  const count = useQuery({
    queryKey: ["cms", "live-visitors", adminId],
    queryFn: async ({ signal }) => {
      const { data, error } = await createClient("cms")
        .rpc("cms_live_visitor_count")
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
    enabled: !!adminId,
    refetchInterval: 5_000,
    refetchIntervalInBackground: false,
    retry: false,
  });

  return (
    <div className="flex items-start gap-4 rounded-xl border bg-white p-5">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#eee8f4] text-[#6c4c85]">
        <Radio aria-hidden="true" className="size-5" />
      </span>
      <div>
        <p className="text-sm text-muted-foreground">
          Live storefront visitors
        </p>
        <p className="mt-1 text-2xl font-semibold tabular-nums">
          {count.isError
            ? "Unavailable"
            : (count.data?.toLocaleString() ?? "Loading…")}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Browser sessions active in the last 45 seconds
        </p>
      </div>
    </div>
  );
}
