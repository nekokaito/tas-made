import type { Database } from "@/types/database";

export type CmsNotification =
  Database["public"]["Tables"]["cms_notifications"]["Row"];
export const notificationQueues = {
  orders: "order",
  payments: "payment",
  "custom-orders": "custom_request",
} as const;
export type NotificationQueue = keyof typeof notificationQueues;

export interface CmsNotificationSummary {
  newest: Pick<CmsNotification, "id" | "created_at" | "is_read"> | null;
  counts: Record<NotificationQueue | "notifications", number>;
}

export interface CmsNotificationPage {
  rows: CmsNotification[];
  total: number;
  pageSize: number;
}

const notificationSections: Partial<Record<string, string>> = {
  order: "orders",
  payment: "payments",
  custom_request: "custom-orders",
  quote_response: "custom-orders",
  customer: "users",
  complaint: "complaints",
};

export function cmsNotificationSection(kind: string) {
  return notificationSections[kind];
}

export function cmsNotificationHref(notice: CmsNotification) {
  const section = cmsNotificationSection(notice.kind);
  return section ? `/cms/${section}?record=${notice.record_id}` : null;
}
