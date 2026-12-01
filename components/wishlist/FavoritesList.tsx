"use client";

import FavoriteProductCard from "@/components/wishlist/FavoriteProductCard";

import Link from "next/link";
import { ArrowRight, Heart } from "lucide-react";
import { useFavorites } from "@/hooks/useFavorites";
import { useCatalog } from "@/hooks/useCatalog";
import CatalogState from "@/components/products/catalog-state";
import SiteLoader from "@/components/shared/site-loader";

export default function FavoritesList() {
  const catalog = useCatalog();
  const { data } = catalog;
  const products = data?.products ?? [];
  const wishlist = useFavorites();
  const { favoriteIds } = wishlist;
  const favorites = products.filter((product) =>
    favoriteIds.includes(product.id),
  );

  return (
    <main className="min-h-screen bg-transparent px-4 pb-32 pt-10 text-foreground md:px-8 md:pb-16">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div>
            <h1 className="loubag-font  text-4xl md:text-5xl">
              Your favorites
            </h1>
          </div>
          <span
            className="flex size-12 shrink-0 items-center justify-center rounded-full bg-secondary text-lg font-bold text-accent"
            aria-label={`${favorites.length} ${favorites.length === 1 ? "favorite" : "favorites"}`}
          >
            {favorites.length}
          </span>
        </div>

        {wishlist.isPending ? (
          <SiteLoader inline label="Finding the little things you love…" />
        ) : wishlist.error ? (
          <div role="alert">
            <p>{wishlist.error.message}</p>
            <button
              type="button"
              className="mt-3 underline"
              onClick={() => void wishlist.retry()}
            >
              Retry
            </button>
          </div>
        ) : !wishlist.authenticated ? (
          <div className="rounded-4xl bg-secondary p-8 text-center">
            <p>Sign in to save and view your favorites.</p>
            <Link href="/login" className="mt-4 inline-block underline">
              Sign in
            </Link>
          </div>
        ) : (
          <CatalogState query={catalog}>
            {wishlist.mutationError && (
              <p role="alert" className="mb-4 text-sm text-red-700">
                {wishlist.mutationError.message}
              </p>
            )}
            {favorites.length === 0 ? (
              <div className="flex min-h-80 flex-col items-center justify-center rounded-4xl bg-secondary px-6 text-center">
                <Heart
                  className="mb-4 size-10 text-accent"
                  aria-hidden="true"
                />
                <h2 className="loubag-font text-2xl">
                  {favoriteIds.length
                    ? "Your saved products are currently unavailable"
                    : "No favorites yet"}
                </h2>
                <p className="mt-2 text-muted-foreground">
                  Tap the heart on a product to save it here.
                </p>
                <Link
                  href="/products"
                  className="mt-6 loubag-font  inline-flex items-center gap-2 rounded-full bg-accent px-5 py-3 font-semibold text-primary-foreground hover:opacity-90"
                >
                  Explore products{" "}
                  <ArrowRight className="size-5" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <ul className="grid grid-cols-2  bg-secondary rounded-4xl p-6 gap-4 md:grid-cols-3 lg:grid-cols-4">
                {favorites.map((product) => (
                  <FavoriteProductCard
                    key={product.id}
                    product={product}
                    saving={wishlist.isSaving}
                    onRemove={() => wishlist.setFavorite(product.id, false)}
                  />
                ))}
              </ul>
            )}
          </CatalogState>
        )}
      </div>
    </main>
  );
}
