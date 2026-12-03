import type { Database } from "@/types/database";

export type Reel = Database["public"]["Tables"]["reels"]["Row"];
export type ReelProduct = { id: string; name: string; product_code: string };
export type CmsReels = { reels: Reel[]; products: ReelProduct[] };
export type PublishedReel = Pick<Reel, "id" | "instagram_url">;
