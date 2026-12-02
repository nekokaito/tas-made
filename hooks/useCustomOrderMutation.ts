import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  customRequestApi,
  type CustomOrderList,
  type CustomOrder,
} from "@/lib/custom-orders";

export function useCustomOrderMutation(customerId: string | undefined) {
  const cache = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (options: RequestInit) => {
      const result = await customRequestApi<{
        customerId: string;
        order: CustomOrder;
      }>(options);
      const activeSession = cache.getQueryData<{
        customer: { id: string };
      } | null>(["customer", "session"]);
      if (
        result.customerId !== customerId ||
        activeSession?.customer.id !== customerId
      )
        throw new Error("Your account changed. Please reload.");
      return result.order;
    },
    onSuccess: (order) => {
      void cache.invalidateQueries({
        queryKey: ["customer", "notifications", customerId],
      });
      cache.setQueryData<CustomOrderList>(
        ["customer", "custom-orders", customerId],
        (previous) =>
          previous
            ? {
                ...previous,
                orders: previous.orders.some((item) => item.id === order.id)
                  ? previous.orders.map((item) =>
                      item.id === order.id ? order : item,
                    )
                  : [order, ...previous.orders],
              }
            : previous,
      );
    },
    onSettled: () =>
      cache.invalidateQueries({
        queryKey: ["customer", "custom-orders", customerId],
      }),
  });
  return { cache, mutation };
}
