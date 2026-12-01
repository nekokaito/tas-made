import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
import { productHref } from "@/lib/product-url";
import type { Product } from "@/types/product";
interface FavoriteProductCardProps {
  product: Product;
  saving: boolean;
  onRemove: () => void;
}
export default function FavoriteProductCard({
  product,
  saving,
  onRemove,
}: FavoriteProductCardProps) {
  return (
    <li className="relative overflow-hidden rounded-3xl bg-secondary shadow-sm">
      <Link href={productHref(product)} className="group block">
        <div className="relative aspect-square overflow-hidden">
          <Image
            src={product.image}
            alt={product.name}
            fill
            sizes="(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 25vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </div>
        <div className="flex flex-wrap items-start justify-between gap-2 p-4">
          <h2 className="loubag-font font-medium">{product.name}</h2>
          <strong className="loubag-font text-accent">
            {new Intl.NumberFormat("en-BD", {
              style: "currency",
              currency: "BDT",
            }).format(product.price)}
          </strong>
        </div>
      </Link>
      <button
        type="button"
        onClick={onRemove}
        disabled={saving}
        aria-label={`Remove ${product.name} from favorites`}
        className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-full bg-secondary text-foreground shadow-sm hover:bg-accent hover:text-primary-foreground"
      >
        <X className="size-5" aria-hidden="true" />
      </button>
    </li>
  );
}
