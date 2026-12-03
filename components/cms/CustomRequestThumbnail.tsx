import Image from "next/image";
import { ReferencePhoto } from "@/components/shared/reference-photo";
import type { CmsRow } from "@/lib/cms/client";

interface CustomRequestThumbnailProps {
  row: CmsRow;
  size: number;
  className: string;
}

export default function CustomRequestThumbnail({
  row,
  size,
  className,
}: CustomRequestThumbnailProps) {
  const reference = row.reference_product;
  if (
    row.is_product_request === true &&
    reference &&
    typeof reference === "object" &&
    !Array.isArray(reference) &&
    typeof reference.image_url === "string" &&
    reference.image_url
  ) {
    return (
      <Image
        src={reference.image_url}
        alt={String(reference.name ?? row.title ?? "Requested product")}
        width={size}
        height={size}
        className={`rounded-lg bg-muted object-cover ${className}`}
      />
    );
  }
  if (row.reference_image_public_id) {
    return (
      <ReferencePhoto
        src={`/api/cms/reference/${row.id}?size=thumbnail`}
        fullSizeSrc={`/api/cms/reference/${row.id}?size=original`}
        alt="Customer reference"
        className={`bg-muted ${className}`}
      />
    );
  }
  return (
    <span
      className={`flex items-center justify-center rounded-lg bg-muted text-xs text-muted-foreground ${className}`}
    >
      No image
    </span>
  );
}
