"use client";

import { productHref } from "@/lib/product-url";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Heart, X } from "lucide-react";
import { useFavorites } from "@/lib/use-favorites";
import { useCatalog } from "@/lib/use-catalog";
import CatalogState from "@/components/products/catalog-state";
import SiteLoader from "@/components/share/site-loader";

export default function WishlistPage() {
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
          <SiteLoader label="Finding the little things you love…" />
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
                  <li
                    key={product.id}
                    className="relative overflow-hidden rounded-3xl bg-secondary shadow-sm"
                  >
                    <Link href={productHref(product)} className="group block">
                      <div className="relative aspect-square overflow-hidden">
                        <Image
                          src={product.image}
                          alt={product.name}
                          fill
                          sizes="(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 25vw"
                          className="object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <div className="flex flex-wrap items-start justify-between gap-2 p-4">
                        <h2 className="loubag-font font-medium">
                          {product.name}
                        </h2>
                        <strong className="loubag-font text-accent">
                          {new Intl.NumberFormat("en-BD", {
                            style: "currency",
                            currency: "BDT",
                          }).format(product.price)}
                        </strong>
                      </div>
                    </Link>
                    <button
                      type="button"
                      onClick={() => wishlist.setFavorite(product.id, false)}
                      disabled={wishlist.isSaving}
                      aria-label={`Remove ${product.name} from favorites`}
                      className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-full bg-secondary text-foreground shadow-sm hover:bg-accent hover:text-primary-foreground"
                    >
                      <X className="size-5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CatalogState>
        )}
      </div>
    </main>
  );
}
