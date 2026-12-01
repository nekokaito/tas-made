"use client";

import { productHref } from "@/lib/product-url";

import { useState, useRef, useLayoutEffect, useEffect } from "react";
import { flushSync } from "react-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { useProductStore } from "@/lib/product-store";
import { useCatalog } from "@/hooks/useCatalog";

export default function RelatedProducts({ productId }: { productId: string }) {
  const { data } = useCatalog();
  const products = data?.products ?? [];
  const [startIndex, setStartIndex] = useState(0);
  const isAnimatingRef = useRef(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  const setProduct = useProductStore((state) => state.setProduct);
  const otherProducts = products.filter((product) => product.id !== productId);
  const count = otherProducts.length;
  const canBrowse = count > 2;

  // Initialize track position to -step on mount or when count changes
  useLayoutEffect(() => {
    if (!canBrowse || !trackRef.current) return;
    const children = trackRef.current.children;
    if (children.length >= 2) {
      const card0 = children[0] as HTMLElement;
      const card1 = children[1] as HTMLElement;
      const step = card1.offsetLeft - card0.offsetLeft;
      gsap.set(trackRef.current, { x: -step });
    }
  }, [canBrowse, count]);

  // Handle window resize to re-align track
  useEffect(() => {
    const handleResize = () => {
      if (isAnimatingRef.current || !canBrowse || !trackRef.current) return;
      const children = trackRef.current.children;
      if (children.length >= 2) {
        const card0 = children[0] as HTMLElement;
        const card1 = children[1] as HTMLElement;
        const step = card1.offsetLeft - card0.offsetLeft;
        gsap.set(trackRef.current, { x: -step });
      }
    };

    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      if (tweenRef.current) {
        tweenRef.current.kill();
      }
    };
  }, [canBrowse]);

  const browse = (direction: 1 | -1) => {
    if (!canBrowse || isAnimatingRef.current || !trackRef.current) return;

    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setStartIndex((index) => (index + direction + count) % count);
      return;
    }

    const track = trackRef.current;
    const children = track.children;
    if (children.length < 4) return;

    const card0 = children[0] as HTMLElement;
    const card1 = children[1] as HTMLElement;
    const step = card1.offsetLeft - card0.offsetLeft;

    isAnimatingRef.current = true;

    // Track rests at -step.
    // Moving next (direction 1): slides left to -2 * step
    // Moving prev (direction -1): slides right to 0
    const targetX = direction === 1 ? -2 * step : 0;

    tweenRef.current = gsap.to(track, {
      x: targetX,
      duration: 0.42,
      ease: "power2.out",
      onComplete: () => {
        // Synchronously update React state and reset transform before the browser paints
        flushSync(() => {
          setStartIndex((prev) => (prev + direction + count) % count);
        });
        gsap.set(track, { x: -step });
        isAnimatingRef.current = false;
      },
    });
  };

  if (count === 0) return null;

  const visibleProducts = Array.from(
    { length: Math.min(2, count) },
    (_, index) => otherProducts[(startIndex + index) % count],
  );

  // When canBrowse is true, render [prev, current0, current1, next]
  // The track rests at -step so current0 & current1 are in view,
  // prev is primed on the left and next is primed on the right.
  const displayedProducts = canBrowse
    ? [
        otherProducts[(startIndex - 1 + count) % count],
        otherProducts[startIndex % count],
        otherProducts[(startIndex + 1) % count],
        otherProducts[(startIndex + 2) % count],
      ]
    : visibleProducts;

  return (
    <section
      aria-label="More products"
      aria-roledescription="carousel"
      className="mx-4 hidden min-h-72 min-w-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-4 rounded-4xl bg-[#ddd3eece] px-4 py-6 md:mx-0 md:grid md:p-6 lg:p-8"
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          browse(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      <h2 className="px-1 font-serif loubag-font text-xl text-foreground">
        You may also like
      </h2>
      <div className="grid min-h-0 grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center gap-2 lg:gap-3">
        <button
          type="button"
          aria-label="Previous products"
          onClick={(e) => {
            gsap.fromTo(
              e.currentTarget,
              { scale: 0.88 },
              { scale: 1, duration: 0.25, ease: "back.out(2)" },
            );
            browse(-1);
          }}
          disabled={!canBrowse}
          className="flex size-10 items-center justify-center rounded-full border border-primary/30 text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-30"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
        </button>

        <div className="h-full min-h-0 min-w-0 overflow-hidden py-1 -my-1">
          <div
            ref={trackRef}
            className={`flex h-full min-h-0 min-w-0 gap-3 lg:gap-4 will-change-transform ${
              canBrowse
                ? "-translate-x-[calc(50%+0.375rem)] lg:-translate-x-[calc(50%+0.5rem)]"
                : ""
            }`}
          >
            {displayedProducts.map((product, idx) => {
              const stableKey =
                count === 3 && idx === 3 ? `${product.id}-clone` : product.id;

              return (
                <Link
                  key={stableKey}
                  href={productHref(product)}
                  onClick={() => setProduct(product)}
                  className="group relative block h-full min-h-40 min-w-0 w-[calc((100%-0.75rem)/2)] lg:w-[calc((100%-1rem)/2)] shrink-0 overflow-hidden rounded-4xl bg-card shadow-sm transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:aspect-[4/5] lg:aspect-auto"
                >
                  <div className="absolute inset-0 overflow-hidden">
                    <Image
                      src={product.image || "/placeholder.svg"}
                      alt={product.name}
                      fill
                      sizes="(min-width: 1280px) 200px, (min-width: 1024px) calc((100vw - 480px) / 4), (min-width: 768px) calc((100vw - 220px) / 2), 1px"
                      className="object-cover transition-transform duration-300 motion-safe:group-hover:scale-105"
                    />
                  </div>
                  <div className="absolute inset-x-2 bottom-3 flex items-center justify-between gap-2 rounded-4xl bg-[#ddd3eeda] px-3 py-3 backdrop-blur-md xl:inset-x-3">
                    <h3 className="min-w-0 flex-1 loubag-font line-clamp-2 text-xs font-medium text-foreground">
                      {product.name}
                    </h3>
                    <p className="shrink-0 text-lg loubag-font font-semibold text-accent xl:text-xl">
                      ৳{product.price}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          aria-label="Next products"
          onClick={(e) => {
            gsap.fromTo(
              e.currentTarget,
              { scale: 0.88 },
              { scale: 1, duration: 0.25, ease: "back.out(2)" },
            );
            browse(1);
          }}
          disabled={!canBrowse}
          className="flex size-10 items-center justify-center rounded-full border border-primary/30 text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-30"
        >
          <ArrowRight className="size-5" aria-hidden="true" />
        </button>
      </div>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {visibleProducts.map((product) => product.name).join(", ")}
      </p>
    </section>
  );
}
