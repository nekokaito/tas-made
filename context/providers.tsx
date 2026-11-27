"use client";

import Header from "@/components/share/navbar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useCartStore } from "@/lib/cart-store";
import { useWishlistStore } from "@/lib/wishlist-store";
import type { Catalog } from "@/lib/use-catalog";

export function Providers({
  children,
  initialCatalog,
}: {
  children: React.ReactNode;
  initialCatalog: Catalog;
}) {
  const [queryClient] = useState(() => {
    const client = new QueryClient();
    client.setQueryData(["catalog"], initialCatalog);
    return client;
  });
  const pathname = usePathname();
  const hideNavPaths =
    pathname.startsWith("/product/") ||
    pathname === "/cms" ||
    pathname.startsWith("/cms/");
  useEffect(() => {
    void useCartStore.persist.rehydrate();
    void useWishlistStore.persist.rehydrate();
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      {!hideNavPaths && <Header />}
      {children}
    </QueryClientProvider>
  );
}
