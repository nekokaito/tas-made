import { create } from "zustand";

type Arrival = { customerId: string; productId: string };

export const favoriteDisplayCount = (
  favoriteIds: string[],
  customerId: string | undefined,
  arrivals: Arrival[],
) =>
  favoriteIds.filter(
    (id) =>
      !arrivals.some(
        (arrival) =>
          arrival.customerId === customerId && arrival.productId === id,
      ),
  ).length;

export const useFavoriteArrivals = create<{
  arrivals: Arrival[];
  hold: (customerId: string, productId: string) => void;
  release: (customerId: string, productId: string) => void;
}>((set) => ({
  arrivals: [],
  hold: (customerId, productId) =>
    set((state) => ({
      arrivals: [
        ...state.arrivals.filter(
          (arrival) =>
            arrival.customerId !== customerId ||
            arrival.productId !== productId,
        ),
        { customerId, productId },
      ],
    })),
  release: (customerId, productId) =>
    set((state) => ({
      arrivals: state.arrivals.filter(
        (arrival) =>
          arrival.customerId !== customerId || arrival.productId !== productId,
      ),
    })),
}));
