"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { authRequest } from "@/lib/auth/client";
import { useCustomerSession } from "@/lib/auth/use-customer-session";
import {
  favoriteDisplayCount,
  useFavoriteArrivals,
} from "@/lib/favorite-arrival-store";

type Favorites = { customerId: string; favoriteIds: string[] };
type SavedFavorite = { customerId: string; productId: string; saved: boolean };
const emptyIds: string[] = [];

export function useFavorites() {
  const session = useCustomerSession();
  const customerId = session.data?.customer.id;
  const arrivals = useFavoriteArrivals((state) => state.arrivals);
  const cache = useQueryClient();
  const router = useRouter();
  const query = useQuery({
    queryKey: ["customer", "favorites", customerId],
    enabled: !!customerId,
    queryFn: async ({ signal }) => {
      const data = await authRequest<Favorites>("favorites", { signal });
      if (data.customerId !== customerId)
        throw new Error("Your account changed. Please reload.");
      return data;
    },
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: async (input: {
      productId: string;
      saved: boolean;
      customerId: string;
    }) => {
      const data = await authRequest<SavedFavorite>("favorites", {
        method: input.saved ? "PUT" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: input.productId }),
      });
      if (data.customerId !== input.customerId)
        throw new Error("Your account changed. Please reload.");
      return data;
    },
    onSuccess: (data, input) => {
      cache.setQueryData<Favorites>(
        ["customer", "favorites", input.customerId],
        (previous) => ({
          customerId: input.customerId,
          favoriteIds: data.saved
            ? [...new Set([...(previous?.favoriteIds ?? []), data.productId])]
            : (previous?.favoriteIds ?? []).filter(
                (id) => id !== data.productId,
              ),
        }),
      );
    },
    onSettled: (_data, _error, input) =>
      cache.invalidateQueries({
        queryKey: ["customer", "favorites", input.customerId],
      }),
  });
  return {
    customerId,
    displayCount: favoriteDisplayCount(
      query.data?.favoriteIds ?? emptyIds,
      customerId,
      arrivals,
    ),
    favoriteIds: query.data?.favoriteIds ?? emptyIds,
    authenticated: !!customerId,
    isPending: session.isPending || (!!customerId && query.isPending),
    error: session.error || query.error,
    mutationError: mutation.error,
    isSaving: mutation.isPending,
    retry: () => {
      mutation.reset();
      return customerId ? query.refetch() : session.refetch();
    },
    setFavorite: (
      productId: string,
      saved: boolean,
      onSuccess?: () => void,
    ) => {
      if (!customerId) {
        router.push("/login");
        return;
      }
      mutation.mutate({ productId, saved, customerId }, { onSuccess });
    },
  };
}
