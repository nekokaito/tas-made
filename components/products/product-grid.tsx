"use client";

import { productHref } from "@/lib/product-url";
import { productGridImageLoader } from "@/lib/product-images";

import Link from "next/link";
import Image from "next/image";
import { useProductStore } from "@/lib/product-store";
import { ProductGridProps } from "@/types/product";
import { motion, useReducedMotion } from "framer-motion";

export default function ProductGrid({ products }: ProductGridProps) {
  const setProduct = useProductStore((state) => state.setProduct);
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="px-4 md:px-8 py-4 md:py-8">
      <motion.div
        initial={{ opacity: shouldReduceMotion ? 1 : 0 }}
        animate={{ opacity: 1 }}
        transition={{
          duration: shouldReduceMotion ? 0 : 0.5,
          ease: [0.25, 0.1, 0.25, 1],
        }}
        className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 md:gap-6"
      >
        {products.map((product) => (
          <Link
            key={product.id}
            href={productHref(product)}
            className="group min-w-0"
            onClick={() => setProduct(product)}
          >
            <motion.div
              whileHover={{ scale: 1.05, y: -5 }}
              transition={{ type: "spring", stiffness: 300 }}
              className="relative h-full bg-primary rounded-2xl md:rounded-4xl overflow-hidden shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="relative aspect-square bg-muted overflow-hidden">
                <Image
                  loader={productGridImageLoader}
                  src={product.image || "/placeholder.svg"}
                  alt={product.name}
                  fill
                  sizes="(max-width: 1023px) 50vw, (max-width: 1279px) 33vw, 25vw"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>

              <div className="flex min-w-0 flex-col items-start gap-1 m-2 bg-[#ddd3eeda] rounded-xl p-2.5 sm:m-3 sm:p-3 md:absolute md:inset-x-3 md:bottom-3 md:m-0 md:flex-row md:items-center md:justify-between md:gap-2 md:rounded-4xl md:p-3">
                <h3 className="min-w-0 flex-1 text-xs sm:text-sm font-medium text-foreground line-clamp-2 wrap-anywhere loubag-font">
                  {product.name}
                </h3>

                <p className="shrink-0 whitespace-nowrap text-[#945d96] font-semibold text-base sm:text-lg md:text-xl loubag-font">
                  ৳{product.price}
                </p>
              </div>
            </motion.div>
          </Link>
        ))}
      </motion.div>
    </div>
  );
}
