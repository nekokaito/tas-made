"use client";

import type { ComponentProps } from "react";
import { useBagDrawer } from "@/lib/bag-drawer-store";

export default function BagTrigger({
  children,
  onClick,
  ...props
}: ComponentProps<"button">) {
  const isOpen = useBagDrawer((state) => state.isOpen);
  const open = useBagDrawer((state) => state.open);
  return (
    <button
      {...props}
      type="button"
      aria-haspopup="dialog"
      aria-controls="purchase-bag"
      aria-expanded={isOpen}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) open();
      }}
    >
      {children}
    </button>
  );
}
