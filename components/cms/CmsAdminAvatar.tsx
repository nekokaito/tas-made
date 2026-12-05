"use client";

import Image from "next/image";
import { useState } from "react";
import { profilePhotoUrl } from "@/lib/auth/avatar";
import { cn } from "@/lib/utils";

interface CmsAdminAvatarProps {
  name: string;
  imageUrl: string | null;
  size?: "small" | "large";
}

export default function CmsAdminAvatar({
  name,
  imageUrl,
  size = "small",
}: CmsAdminAvatarProps) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "A";
  const large = size === "large";
  const pixels = large ? 88 : 32;

  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-full bg-[#eee8f4] font-semibold text-[#604075] ring-1 ring-[#dfd4e8]",
        large ? "size-[88px] text-2xl" : "size-8 text-xs",
      )}
    >
      {imageUrl && failedImage !== imageUrl ? (
        <Image
          src={profilePhotoUrl(imageUrl, large ? 192 : 64)}
          width={pixels}
          height={pixels}
          alt=""
          unoptimized
          className="size-full object-cover"
          onError={() => setFailedImage(imageUrl)}
        />
      ) : (
        initials
      )}
    </span>
  );
}
