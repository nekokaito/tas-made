import "server-only";
import { unstable_cache } from "next/cache";
import { z } from "zod";
import { checkDatabase, CmsError } from "@/lib/cms/errors";
import { readJson } from "@/lib/cms/http";
import { normalizeReelUrl } from "@/lib/reel-url";
import { createPublicClient } from "@/lib/supabase/public";
import type { createClient } from "@/lib/supabase/server";
import type { CmsReels, PublishedReel } from "@/types/reel";

type Client = Awaited<ReturnType<typeof createClient>>;

const reelInput = z.object({
  instagram_url: z
    .string()
    .max(2048)
    .transform((url, context) => {
      const normalized = normalizeReelUrl(url);
      if (normalized) return normalized;
      context.addIssue({
        code: "custom",
        message: "Enter a valid Instagram Reel URL.",
      });
      return z.NEVER;
    }),
  product_id: z.string().uuid().nullable(),
  is_published: z.boolean(),
});

async function readPages<Row>(
  read: (
    start: number,
    end: number,
  ) => PromiseLike<{
    data: Row[] | null;
    error: { code: string; message: string } | null;
  }>,
): Promise<Row[]> {
  const pageSize = 500;
  const rows: Row[] = [];
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await read(start, start + pageSize - 1);
    checkDatabase(error);
    if (!data) throw new Error("Missing data for the Reels request.");
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

export async function readPublishedReels(): Promise<PublishedReel[]> {
  const client = createPublicClient();
  return readPages((start, end) =>
    client
      .from("reels")
      .select("id,instagram_url")
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .order("id")
      .range(start, end),
  );
}

export const getCachedPublishedReels = unstable_cache(
  readPublishedReels,
  ["published-reels"],
  {
    revalidate: 300,
    tags: ["published-reels"],
  },
);

export async function readCmsReels(client: Client): Promise<CmsReels> {
  const [reels, products] = await Promise.all([
    readPages((start, end) =>
      client
        .from("reels")
        .select("*")
        .order("created_at", { ascending: false })
        .order("id")
        .range(start, end),
    ),
    readPages((start, end) =>
      client
        .from("products")
        .select("id,name,product_code")
        .order("name")
        .order("id")
        .range(start, end),
    ),
  ]);
  return { reels, products };
}

export async function writeCmsReel(
  client: Client,
  request: Request,
  id: string | null,
) {
  if (request.method === "DELETE" && id) {
    const result = await client
      .from("reels")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();
    checkDatabase(result.error);
    if (!result.data) throw new CmsError(404, "Reel not found.");
    return { ok: true };
  }
  if (request.method !== (id ? "PATCH" : "POST"))
    throw new CmsError(405, "Unsupported reel operation.");

  const input = reelInput.parse(await readJson(request));
  const query = id
    ? client.from("reels").update(input).eq("id", id)
    : client.from("reels").insert(input);
  const result = await query.select("id").maybeSingle();
  if (result.error?.code === "23505")
    throw new CmsError(409, "This Instagram Reel is already saved.");
  if (result.error?.code === "23503")
    throw new CmsError(409, "The selected product no longer exists.");
  checkDatabase(result.error);
  if (!result.data) throw new CmsError(404, "Reel not found.");
  return { id: result.data.id };
}
