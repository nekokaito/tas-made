import type { Database } from "@/types/database";

export type CustomOrder = Pick<
  Database["public"]["Tables"]["custom_orders"]["Row"],
  | "id"
  | "product_code"
  | "title"
  | "description"
  | "reference_product_id"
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

export async function customRequestApi<T>(
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch("/api/custom-orders", {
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
