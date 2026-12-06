import { getCachedCatalog } from "@/lib/cms/catalog";

export const runtime = "nodejs";
export async function GET() {
  try {
    return Response.json(await getCachedCatalog(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json(
      { error: "Unable to load the catalog." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
