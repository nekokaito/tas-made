import "server-only";
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "@/lib/supabase/config";
import type { Database } from "@/types/database";
import type { Product } from "@/types/product";

export async function readCatalog() {
  const { url, publishableKey } = getSupabaseConfig();
  // Public browsing always uses anonymous RLS, including for signed-in admins.
  const client = createClient<Database>(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  });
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
