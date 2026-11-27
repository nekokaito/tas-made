import { readCatalog } from "@/lib/cms/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return Response.json(await readCatalog(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json(
      { error: "Unable to load the catalog." },
      { status: 500 },
    );
  }
}
