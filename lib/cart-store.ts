import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Product } from "@/types/product";
import type { CheckoutOrder } from "@/lib/checkout-payment";

export type CartItem = {
  product: Product;
  quantity: number;
};

type CartStore = {
  items: CartItem[];
  addItem: (product: Product) => void;
  addCustomOrderItem: (product: Product) => void;
  changeQuantity: (productId: string, amount: number) => void;
  removeItem: (productId: string) => void;
  consumeCheckout: (purchased: CheckoutOrder["items"]) => void;
};

export const selectCartItemCount = (state: CartStore) =>
  state.items.reduce((count, item) => count + item.quantity, 0);

export const selectCartSubtotal = (state: CartStore) =>
  state.items.reduce(
    (total, item) => total + item.product.price * item.quantity,
    0,
  );

export const useCartStore = create<CartStore>()(
  persist(
    (set) => ({
      items: [],

      addItem: (product) =>
        set((state) => {
          const existing = state.items.find(
            (item) => item.product.id === product.id,
          );
          if (
            product.stock !== undefined &&
            (existing?.quantity ?? 0) >= product.stock
          )
            return state;

          return {
            items: existing
              ? state.items.map((item) =>
                  item.product.id === product.id
                    ? { product, quantity: item.quantity + 1 }
                    : item,
                )
              : [...state.items, { product, quantity: 1 }],
          };
        }),

      addCustomOrderItem: (product) =>
        set((state) => ({
          items: state.items.some(
            (item) => item.product.customOrderId === product.customOrderId,
          )
            ? state.items
            : [...state.items, { product, quantity: 1 }],
        })),

      changeQuantity: (productId, amount) => {
        if (!Number.isSafeInteger(amount) || amount === 0) return;

        set((state) => {
          const item = state.items.find(
            (item) =>
              item.product.id === productId && !item.product.customOrderId,
          );
          if (!item) return state;

          const quantity = item.quantity + amount;
          if (
            !Number.isSafeInteger(quantity) ||
            (amount > 0 &&
              item.product.stock !== undefined &&
              quantity > item.product.stock)
          )
            return state;

          return {
            items:
              quantity <= 0
                ? state.items.filter((entry) => entry !== item)
                : state.items.map((entry) =>
                    entry === item ? { ...entry, quantity } : entry,
                  ),
          };
        });
      },

      removeItem: (productId) =>
        set((state) => ({
          items: state.items.filter(
            (item) =>
              item.product.id !== productId || !!item.product.customOrderId,
          ),
        })),

      consumeCheckout: (purchased) =>
        set((state) => ({
          items: state.items
            .map((item) => {
              const matched = purchased.find(({ productId, customOrderId }) =>
                item.product.customOrderId
                  ? customOrderId === item.product.customOrderId
                  : productId === item.product.id,
              );
              return matched
                ? { ...item, quantity: item.quantity - matched.quantity }
                : item;
            })
            .filter((item) => item.quantity > 0),
        })),
    }),
    {
      name: "tas-made-bag",
      version: 2,
      // Numeric demo IDs cannot be matched safely to CMS UUIDs.
      migrate: () => ({ items: [] }),

      storage: createJSONStorage(() => {
        if (typeof window === "undefined") {
          throw new Error("Browser storage is unavailable");
        }

        return window.localStorage;
      }),

      partialize: (state) => ({ items: state.items }),
      skipHydration: true,
    },
  ),
);
