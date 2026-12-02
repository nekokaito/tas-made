"use client";

import type { ReactElement } from "react";
import * as Tooltip from "@radix-ui/react-tooltip";

interface NavbarTooltipProps {
  label: string;
  children: ReactElement;
}

export default function NavbarTooltip({ label, children }: NavbarTooltipProps) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side="bottom"
          sideOffset={8}
          collisionPadding={8}
          className="z-50 rounded-md bg-[#61364e] px-2 py-1 text-xs text-white"
        >
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
