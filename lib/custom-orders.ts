import type { Product } from "@/types/product";
import type { Database } from "@/types/database";

export type CustomOrder = Pick<
  Database["public"]["Tables"]["custom_orders"]["Row"],
  | "id"
  | "product_code"
  | "title"
  | "description"
  | "reference_product_id"
  | "is_product_request"
  | "quoted_price"
  | "admin_note"
  | "created_at"
  | "accepted_at"
> & {
  status:
    "pending" | "quoted" | "accepted" | "rejected" | "declined" | "ordered";
  hasImage: boolean;
};

export type CustomOrderList = {
  customerId: string;
  orders: CustomOrder[];
};

export function isCustomProductCode(code: string): boolean {
  return /^TAS-CS[0-9]{3,19}$/.test(code);
}

export function customOrderHref(productCode: string): string {
  return `/custom-order/${encodeURIComponent(productCode)}`;
}

export async function customRequestApi<T>(
  options: RequestInit = {},
  filters?: Record<string, string>,
): Promise<T> {
  const url = filters
    ? `/api/custom-orders?${new URLSearchParams(filters)}`
    : "/api/custom-orders";
  const response = await fetch(url, {
    ...options,
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok)
    throw new Error(
      data.error || "Your request could not be saved. Please retry.",
    );
  return data as T;
}

export function statusLabel(status: CustomOrder["status"]) {
  const labels = {
    pending: "Pending",
    quoted: "Quote ready",
    accepted: "Accepted",
    rejected: "Rejected",
    declined: "Declined",
    ordered: "Ordered",
  };
  return labels[status];
}

export function productFromCustomOrder(
  order: CustomOrder,
  products: Product[],
): Product {
  const reference = products.find(
    (product) => product.id === order.reference_product_id,
  );
  return {
    id: `custom:${order.id}`,
    customOrderId: order.id,
    productCode: order.product_code,
    name: order.title,
    price: order.quoted_price ?? 0,
    image: reference?.image ?? "/tas-logo.png",
    description: order.description,
  };
}
