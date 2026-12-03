"use client";
import { useQuery } from "@tanstack/react-query";
import { authRequest } from "@/lib/auth/client";
import type { Database } from "@/types/database";

type NoticeRequest = Pick<
  Database["public"]["Tables"]["custom_orders"]["Row"],
  "title" | "product_code" | "is_product_request"
> & {
  referenceProduct: Pick<
    Database["public"]["Tables"]["products"]["Row"],
    "product_code"
  > | null;
};

export type Notice = Pick<
  Database["public"]["Tables"]["notifications"]["Row"],
  "id" | "title" | "message" | "created_at" | "is_read"
> & {
  customRequest: NoticeRequest | null;
};
interface NotificationPage {
  customerId: string;
  items: Notice[];
  count: number;
  hasMore: boolean;
}

export function useNotifications(
  customerId: string | undefined,
  view: "unread" | "history",
  page = 1,
) {
  return useQuery({
    queryKey: ["customer", "notifications", customerId, view, page],
    enabled: !!customerId,
    queryFn: async ({ signal }) => {
      const data = await authRequest<NotificationPage>(
        `notifications?view=${view}&page=${page}`,
        { signal },
      );
      if (data.customerId !== customerId)
        throw new Error("Your account changed. Please reload.");
      return data;
    },
    refetchInterval: 30000,
    retry: false,
  });
}
