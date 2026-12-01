"use client";

import Header from "@/components/shared/navbar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useCartStore } from "@/lib/cart-store";
import { isProductPath } from "@/lib/product-url";
import { SessionManager } from "@/components/auth/session-manager";
import StorefrontExtras from "@/components/shared/storefront-extras";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const pathname = usePathname();
  const hideNavPaths =
    pathname === "/login" ||
    pathname === "/signup" ||
    isProductPath(pathname) ||
    pathname === "/cms" ||
    pathname.startsWith("/cms/");
  useEffect(() => {
    void useCartStore.persist.rehydrate();
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <SessionManager />
      {!hideNavPaths && <Header />}
      {pathname === "/" ? (
        children
      ) : (
        <div className="site-content">{children}</div>
      )}
      <StorefrontExtras />
    </QueryClientProvider>
  );
}
