import type { Json } from "@/types/database";
import { notifySessionChanged } from "@/lib/auth/session-store";

export type CmsRow = { id: string; [key: string]: Json | undefined };
export type CmsList = {
  rows: CmsRow[];
  total: number;
  page: number;
  pageSize: number;
};
export type CmsDetail = { record: CmsRow; related?: Record<string, Json> };

export function requestProductCode(
  row: CmsRow,
  reference = row.reference_product,
): Json | undefined {
  if (row.is_product_request !== true) return row.product_code;
  if (reference && typeof reference === "object" && !Array.isArray(reference))
    return reference.product_code;
  return undefined;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function cmsApi<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(`/api/cms/${path}`, {
    ...options,
    cache: "no-store",
  });
  const data = await response.json();
  if (
    response.status === 401 ||
    (response.ok &&
      path === "session" &&
      options?.method &&
      options.method !== "GET")
  )
    notifySessionChanged("cms");
  if (!response.ok)
    throw new ApiError(
      response.status,
      data.error || "Request failed. Please retry.",
    );
  return data as T;
}
export const currency = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
});
export function display(value: Json | undefined, key = ""): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (
    [
      "price",
      "quoted_price",
      "amount",
      "total_amount",
      "subtotal",
      "delivery_charge",
      "unit_price",
    ].includes(key)
  )
    return currency.format(Number(value));
  if (key.endsWith("_at") && typeof value === "string")
    return new Intl.DateTimeFormat("en-BD", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Dhaka",
    }).format(new Date(value));
  if (Array.isArray(value)) return value.map((item) => String(item)).join(", ");
  const text = String(value);
  return key === "status" ? text.replaceAll("_", " ") : text;
}
export const labels: Record<string, string> = {
  dashboard: "Dashboard",
  guide: "Guide Section",
  products: "Products",
  reels: "Reels",
  categories: "Categories",
  users: "Customers",
  "custom-orders": "Custom requests",
  orders: "Orders",
  payments: "Payments",
  "payment-methods": "Receiving accounts",
  notifications: "Notifications",
  complaints: "Complaints",
  additional: "Additional",
  analytics: "Analytics",
  profile: "My profile",
};
export function label(key: string) {
  return (
    labels[key] ||
    key.replace(/_/g, " ").replace(/^./, (char) => char.toUpperCase())
  );
}

export function orderStatusLabel(status: Json | undefined) {
  switch (status) {
    case "pending":
      return "Pending";
    case "completed":
      return "Delivered";
    case "not_completed":
      return "Cancelled";
    default:
      return display(status, "status");
  }
}
