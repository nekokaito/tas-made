"use client";

import Link from "next/link";
import { ArrowLeft, Heart, ShoppingBag } from "lucide-react";
import BagTrigger from "@/components/shared/bag-trigger";
import { useFavorites } from "@/hooks/useFavorites";
import { selectCartItemCount, useCartStore } from "@/lib/cart-store";

export default function ProductDetailHeader() {
  const itemCount = useCartStore(selectCartItemCount);
  const favoriteCount = useFavorites().displayCount;

  return (
    <header className="sticky bg-secondary top-0 z-40 border-b border-border">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-4 md:px-8 md:py-6">
        <Link
          href="/products"
          aria-label="Back to products"
          className="bg-accent text-primary-foreground hover:opacity-90 rounded-full px-2 py-2"
        >
          <ArrowLeft className="w-6 h-6" aria-hidden="true" />
        </Link>
        <div className="flex items-center gap-3">
          <Link
            href="/wishlist"
            data-favorite-target="product"
            aria-label={`View favorites, ${favoriteCount} ${favoriteCount === 1 ? "item" : "items"}`}
            className="relative rounded-full bg-accent px-2 py-2 text-primary-foreground hover:opacity-90"
          >
            <Heart className="size-6" />
            {favoriteCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -right-2 -top-2 flex min-w-5 h-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground"
              >
                {favoriteCount}
              </span>
            )}
          </Link>
          <BagTrigger
            data-bag-target="product"
            aria-label={`View bag, ${itemCount} ${itemCount === 1 ? "item" : "items"}`}
            className="relative bg-accent text-primary-foreground hover:opacity-90 rounded-full px-2 py-2"
          >
            <ShoppingBag className="w-6 h-6" />
            {itemCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -right-2 -top-2 flex min-w-5 h-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground"
              >
                {itemCount}
              </span>
            )}
          </BagTrigger>
        </div>
      </div>
    </header>
  );
}
