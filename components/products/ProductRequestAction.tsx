"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import { useCustomOrderMutation } from "@/hooks/useCustomOrderMutation";
import {
  customOrderHref,
  customRequestApi,
  type CustomOrderList,
} from "@/lib/custom-orders";

interface ProductRequestActionProps {
  productId: string;
  className: string;
}

export default function ProductRequestAction({
  productId,
  className,
}: ProductRequestActionProps) {
  const session = useCustomerSession();
  const customerId = session.data?.customer.id;
  const { cache, mutation } = useCustomOrderMutation(customerId);
  const queryKey = ["customer", "custom-orders", customerId, "product", productId];
  const requests = useQuery({
    queryKey,
    enabled: !!customerId,
    queryFn: async ({ signal }) => {
      const result = await customRequestApi<CustomOrderList>(
        { signal },
        { product: productId },
      );
      if (result.customerId !== customerId)
        throw new Error("Your account changed. Please reload.");
      return result;
    },
    refetchInterval: 30_000,
    retry: false,
  });
  const order = requests.data?.orders[0];
  const actionClass = `w-full ${className}`;

  async function submitRequest() {
    if (!customerId || mutation.isPending) return;
    try {
      const order = await mutation.mutateAsync({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      cache.setQueryData<CustomOrderList>(queryKey, {
        customerId,
        orders: [order],
      });
    } catch {
      // The catalog may have changed since this page was opened.
      void cache.invalidateQueries({ queryKey: ["catalog"] });
    }
  }

  return (
    <div className="min-w-0 flex-1">
      <p className="mb-1 text-center text-sm text-muted-foreground">
        Out of stock
      </p>
      {order ? (
        <Link href={customOrderHref(order.product_code)} className={actionClass}>
          {order.status === "pending" ? "Requested · View request" : "View request"}
        </Link>
      ) : session.isError ? (
        <button type="button" onClick={() => void session.refetch()} className={actionClass}>
          Retry sign-in check
        </button>
      ) : session.isSuccess && !customerId ? (
        <Link href="/login" className={actionClass}>
          Request additional
        </Link>
      ) : (
        <button
          type="button"
          disabled={session.isPending || requests.isPending || mutation.isPending}
          onClick={() => void submitRequest()}
          className={actionClass}
        >
          {mutation.isPending ? "Sending request…" : "Request additional"}
        </button>
      )}
      {(session.error || mutation.error || requests.error) && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {(session.error || mutation.error || requests.error)?.message}
        </p>
      )}
    </div>
  );
}
