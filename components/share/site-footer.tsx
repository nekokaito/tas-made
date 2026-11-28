"use client";
import { isProductPath } from "@/lib/product-url";

import { usePathname } from "next/navigation";
import HomeFooter from "@/components/home/home-footer";

export default function SiteFooter() {
  const pathname = usePathname();

  if (pathname && isProductPath(pathname)) return null;

  return <HomeFooter />;
}
