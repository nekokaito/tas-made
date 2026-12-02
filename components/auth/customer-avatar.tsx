"use client";

import Image from "next/image";
import { User } from "lucide-react";
import { useState } from "react";
import * as Tooltip from "@radix-ui/react-tooltip";
import { customerPhotoUrl } from "@/lib/auth/avatar";
import { useCustomerSession } from "@/hooks/useCustomerSession";

interface CustomerAvatarProps {
  showNameTooltip?: boolean;
  showTitle?: boolean;
}

export default function CustomerAvatar({
  showNameTooltip = false,
  showTitle = true,
}: CustomerAvatarProps) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const { data, error } = useCustomerSession();
  const image = data?.customer.image_url;
  const name = data?.customer.name?.trim();
  const avatar = (
    <span
      className="flex size-8 items-center justify-center overflow-hidden rounded-full"
      title={
        showTitle && !showNameTooltip
          ? error?.message || name || "Your profile"
          : undefined
      }
    >
      {image && image !== failedImage ? (
        <Image
          src={customerPhotoUrl(image, 64)}
          alt=""
          width={32}
          height={32}
          unoptimized
          className="size-8 rounded-full object-cover"
          onError={() => setFailedImage(image)}
        />
      ) : (
        <User className="size-6 text-foreground" aria-hidden="true" />
      )}
    </span>
  );

  if (!showNameTooltip || !name) return avatar;

  return (
    <Tooltip.Provider delayDuration={150}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <button
            type="button"
            aria-label="Request author"
            className="shrink-0 rounded-full bg-[#f3e6ef] ring-1 ring-[#d8b6c8] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#925b79]"
          >
            {avatar}
          </button>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            sideOffset={7}
            className="z-50 max-w-64 rounded-lg bg-[#71344f] px-3 py-1.5 text-sm text-white shadow-md [overflow-wrap:anywhere]"
          >
            {name}
            <Tooltip.Arrow className="fill-[#71344f]" />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}
