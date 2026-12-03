"use client";

import { useState } from "react";
import Image from "next/image";
import { User } from "lucide-react";
import { customerPhotoUrl } from "@/lib/auth/avatar";

interface CustomerThumbnailProps {
  imageUrl: unknown;
  alt?: string;
}

export function CustomerThumbnail({
  imageUrl,
  alt = "Customer profile picture",
}: CustomerThumbnailProps) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  return (
    <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted">
      {typeof imageUrl === "string" && imageUrl && imageUrl !== failedImage ? (
        <Image
          src={customerPhotoUrl(imageUrl, 64, 20)}
          alt={alt}
          width={32}
          height={32}
          unoptimized
          className="size-8 rounded-full object-cover"
          onError={() => setFailedImage(imageUrl)}
        />
      ) : (
        <User
          className="size-4 text-muted-foreground"
          aria-label="No profile picture"
        />
      )}
    </span>
  );
}
