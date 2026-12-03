import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { PublishedReel } from "@/types/reel";
import ReelFeed from "./ReelFeed";
import ReelsBackdrop from "./ReelsBackdrop";
import styles from "./reels-backdrop.module.css";

interface ReelsSectionProps {
  reels: PublishedReel[] | null;
}

export default function ReelsSection({ reels }: ReelsSectionProps) {
  return (
    <main className={styles.scene}>
      {reels?.length ? (
        <>
          <ReelsBackdrop />
          <ReelFeed reels={reels} />
        </>
      ) : (
        <section className="mx-auto grid max-w-xl justify-items-center gap-4 px-5 py-20 text-center">
          <h1 className="loubag-font text-3xl text-[#573d55]">Reels</h1>
          {reels ? (
            <p className="text-muted-foreground">
              No reels have been published yet.
            </p>
          ) : (
            <>
              <p role="alert" className="text-muted-foreground">
                Reels couldn&apos;t load. Please try again.
              </p>
              <form action="/reels" method="get">
                <button className="text-sm underline underline-offset-4">
                  Try again
                </button>
              </form>
            </>
          )}
          <Link href="/" className="back-button">
            <ArrowLeft size={16} aria-hidden="true" /> Back to home
          </Link>
        </section>
      )}
    </main>
  );
}
