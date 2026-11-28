import { endpoint } from "@/lib/cms/http";
import { getCms, writeCms } from "@/lib/cms/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ path: string[] }> };

export async function GET(request: Request, context: Context) {
  return endpoint(async () => getCms(request, (await context.params).path));
}
async function write(request: Request, context: Context) {
  return endpoint(async () => writeCms(request, (await context.params).path));
}
export { write as POST, write as PATCH, write as PUT, write as DELETE };
