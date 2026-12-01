"use client";
import { useQuery } from "@tanstack/react-query";
import type { Product } from "@/types/product";

export type Catalog = { products: Product[]; revision: string };
export function useCatalog() {
  return useQuery<Catalog>({
    queryKey: ["catalog"],
    queryFn: async () => {
      const response = await fetch("/api/catalog", { cache: "no-store" });
      if (!response.ok) throw new Error("Could not load products.");
      return response.json();
    },
    refetchOnWindowFocus: true,
  });
}
