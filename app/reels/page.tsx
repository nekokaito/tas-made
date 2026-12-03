import type { Metadata } from "next";
import { Suspense } from "react";
import PublishedReels from "@/components/reels/PublishedReels";
import ReelsSkeleton from "@/components/reels/ReelsSkeleton";

export const metadata: Metadata = {
  title: "Reels | Tas Made",
  description:
    "Watch Tas Made's handmade crochet reels and shop featured pieces.",
};

export default function ReelsPage() {
  return (
    <Suspense fallback={<ReelsSkeleton />}>
      <PublishedReels />
    </Suspense>
  );
}
