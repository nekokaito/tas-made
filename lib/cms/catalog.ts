import "server-only";
import { unstable_cache } from "next/cache";
import { createHash } from "node:crypto";
import { createPublicClient } from "@/lib/supabase/public";
import type { Product } from "@/types/product";

export async function readCatalog() {
  // Public browsing always uses anonymous RLS, including for signed-in admins.
  const client = createPublicClient();
  const products: Product[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client
      .from("products")
      .select(
        "id,product_code,name,slug,price,image_url,description,tags,bestseller,stock,category_id,categories(id,name,slug)",
      )
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) throw new Error("Unable to load the catalog.", { cause: error });
    for (const row of data) {
      products.push({
        id: row.id,
        productCode: row.product_code,
        name: row.name,
        slug: row.slug,
        price: Number(row.price),
        image: row.image_url,
        description: row.description,
        tags: row.tags,
        isBestSeller: row.bestseller,
        stock: row.stock,
        categoryId: row.category_id,
        category: row.categories ?? undefined,
      });
    }
    if (data.length < pageSize) break;
  }
  return {
    products,
    revision: createHash("sha256")
      .update(JSON.stringify(products))
      .digest("hex"),
  };
}

export const getCachedCatalog = unstable_cache(
  readCatalog,
  ["storefront-catalog"],
  {
    revalidate: 30,
    tags: ["storefront-catalog"],
  },
);
