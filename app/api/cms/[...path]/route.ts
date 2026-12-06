import { revalidateTag } from "next/cache";
import { endpoint } from "@/lib/cms/http";
import { getCms, writeCms } from "@/lib/cms/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ path: string[] }> };

export async function GET(request: Request, context: Context) {
  return endpoint(async () => getCms(request, (await context.params).path));
}
async function write(request: Request, context: Context) {
  return endpoint(async () => {
    const { path } = await context.params;
    const result = await writeCms(request, path);
    if (["products", "categories", "orders", "payments"].includes(path[0]))
      revalidateTag("storefront-catalog", { expire: 0 });
    if (path[0] === "reels") revalidateTag("published-reels", { expire: 0 });
    return result;
  });
}
export { write as POST, write as PATCH, write as PUT, write as DELETE };
