"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useBagDrawer } from "@/lib/bag-drawer-store";

export default function OpenBag() {
  const router = useRouter();
  const open = useBagDrawer((state) => state.open);
  useEffect(() => {
    open();
    router.replace("/products");
  }, [open, router]);
  return <div className="min-h-dvh" data-page-loading="" aria-hidden="true" />;
}
