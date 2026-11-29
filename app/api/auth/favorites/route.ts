import { z } from "zod";
import { requireCustomer } from "@/lib/auth/customer";
import { AuthError, authEndpoint, readJson, sameOrigin } from "@/lib/auth/http";

export const dynamic = "force-dynamic";
const favoriteInput = z.object({ productId: z.string().uuid() }).strict();

export async function GET() {
  return authEndpoint(async () => {
    const { supabase, customer } = await requireCustomer();
    const favoriteIds: string[] = [];
    const pageSize = 500;
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await supabase
        .from("favorites")
        .select("product_id")
        .eq("user_id", customer.id)
        .order("product_id")
        .range(offset, offset + pageSize - 1);
      if (error || !data)
        throw new AuthError(
          503,
          "Your favorites couldn't be loaded. Please retry.",
        );
      favoriteIds.push(...data.map((row) => row.product_id));
      if (data.length < pageSize) break;
    }
    return { customerId: customer.id, favoriteIds };
  });
}

async function saveFavorite(request: Request, saved: boolean) {
  return authEndpoint(async () => {
    if (!sameOrigin(request))
      throw new AuthError(403, "Invalid request origin.");
    const { supabase, customer } = await requireCustomer();
    const { productId } = favoriteInput.parse(await readJson(request));
    if (saved) {
      const product = await supabase
        .from("products")
        .select("id")
        .eq("id", productId)
        .eq("is_active", true)
        .maybeSingle();
      if (product.error)
        throw new AuthError(
          503,
          "We couldn't check this product. Please retry.",
        );
      if (!product.data)
        throw new AuthError(404, "This product is no longer available.");
    }
    const { error } = saved
      ? await supabase
          .from("favorites")
          .upsert(
            { user_id: customer.id, product_id: productId },
            { onConflict: "user_id,product_id", ignoreDuplicates: true },
          )
      : await supabase
          .from("favorites")
          .delete()
          .eq("user_id", customer.id)
          .eq("product_id", productId);
    if (error)
      throw new AuthError(
        503,
        "Your favorites couldn't be updated. Please retry.",
      );
    return { customerId: customer.id, productId, saved };
  });
}

export const PUT = (request: Request) => saveFavorite(request, true);
export const DELETE = (request: Request) => saveFavorite(request, false);
