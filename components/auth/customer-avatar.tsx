"use client";

import Image from "next/image";
import { User } from "lucide-react";
import { useState } from "react";
import { customerPhotoUrl } from "@/lib/auth/avatar";
import { useCustomerSession } from "@/lib/auth/use-customer-session";

export default function CustomerAvatar() {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const { data, error } = useCustomerSession();
  const image = data?.customer.image_url;
  return (
    <span
      className="flex size-8 items-center justify-center overflow-hidden rounded-full"
      title={error ? error.message : data?.customer.name || "Your profile"}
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
}
