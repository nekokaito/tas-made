import { readPublishedReels } from "@/lib/reels-data";
import ReelsSection from "./ReelsSection";

export default async function PublishedReels() {
  const reels = await readPublishedReels().catch((error: unknown) => {
    console.error("Unable to load published reels", {
      type: error instanceof Error ? error.name : "UnknownError",
    });
    return null;
  });
  return <ReelsSection reels={reels} />;
}
