import { Plus } from "lucide-react";
import SparkleButton from "@/components/shared/SparkleButton";
import ReelVideo from "./reel-video";
import styles from "./reel-story.module.css";

export default function ReelStory() {
  return (
    <section className={styles.section} aria-labelledby="reel-story-title">
      <div className={styles.content}>
        <h2 id="reel-story-title" className={`${styles.title} loubag-font`}>
          From a little idea to something you can hold.
        </h2>
        <p className={` ${styles.description} `}>
          Every crochet piece starts with a thought. We sketch the idea, work
          out the details, then bring it to life one careful stitch at a time.
          The little finishing touches make each piece feel like its own.
        </p>
        <SparkleButton
          href="/custom-order"
          animateOnView
          className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-[8px_12px_10px_7px] border border-[#bc98b6] bg-[#f8eaf4] px-4 py-2 text-sm font-semibold text-[#653653] shadow-[0_2px_0_#b990af75] transition-colors hover:bg-[#f1dbed] focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-[#925b79] max-sm:mx-auto max-sm:flex max-sm:w-fit"
        >
          <Plus
            aria-hidden="true"
            className="size-6 shrink-0 rounded-[5px] bg-[#ead0e5] p-1"
          />
          Make Your Custom Order
        </SparkleButton>
      </div>
      <div className={styles.videoWrap}>
        <ReelVideo
          src="/videos/crochet-reel.mp4"
          poster="/videos/crochet-reel-poster.jpg"
          title="Make a flower pot with me"
        />
      </div>
    </section>
  );
}
