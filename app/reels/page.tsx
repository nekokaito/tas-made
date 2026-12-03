import type { Metadata } from "next";
import ReelsSection from "@/components/reels/ReelsSection";
import { readPublishedReels } from "@/lib/reels-data";

export const metadata: Metadata = {
  title: "Reels | Tas Made",
  description:
    "Watch Tas Made's handmade crochet reels and shop featured pieces.",
};

export default async function ReelsPage() {
  const reels = await readPublishedReels().catch((error: unknown) => {
    console.error("Unable to load published reels", {
      type: error instanceof Error ? error.name : "UnknownError",
    });
    return null;
  });
  return <ReelsSection reels={reels} />;
}
