import Image from "next/image";
import type { Json } from "@/types/database";

export function RequestProduct({ product }: { product: Json | undefined }) {
  if (!product || typeof product !== "object" || Array.isArray(product))
    return (
      <section className="space-y-3 rounded-lg border p-4">
        <h3 className="font-semibold">Reference product</h3>
        <p className="text-sm text-muted-foreground">Product unavailable.</p>
      </section>
    );
  const name =
    typeof product.name === "string" ? product.name : "Unnamed product";
  return (
    <section className="space-y-3 rounded-lg border p-4">
      <h3 className="font-semibold">Reference product</h3>
      <div className="flex min-w-0 items-center gap-4">
        {typeof product.image_url === "string" && product.image_url ? (
          <Image
            src={product.image_url}
            alt={name}
            width={96}
            height={96}
            className="size-24 shrink-0 rounded-lg bg-muted object-cover"
          />
        ) : (
          <span className="flex size-24 shrink-0 items-center justify-center rounded-lg bg-muted text-xs text-muted-foreground">
            No image
          </span>
        )}
        <p className="min-w-0 text-sm font-medium [overflow-wrap:anywhere]">
          {name}
        </p>
      </div>
    </section>
  );
}
