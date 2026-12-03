"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PublishedReel } from "@/types/reel";
import InstagramReelEmbed from "./InstagramReelEmbed";
import styles from "./reels.module.css";

interface ReelFeedProps {
  reels: PublishedReel[];
}

export default function ReelFeed({ reels }: ReelFeedProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  function moveTo(index: number) {
    const rail = viewport.current;
    if (!rail || index < 0 || index >= reels.length) return;
    rail.scrollTo({ top: index * rail.clientHeight });
  }

  return (
    <div className={styles.viewer}>
      <h1 className="sr-only">Reels</h1>
      {reels.length > 1 && (
        <div
          className={styles.controls}
          aria-label="Reel navigation"
          role="group"
        >
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Previous reel"
            disabled={active === 0}
            onClick={() => moveTo(active - 1)}
          >
            <ChevronUp aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Next reel"
            disabled={active === reels.length - 1}
            onClick={() => moveTo(active + 1)}
          >
            <ChevronDown aria-hidden="true" />
          </Button>
        </div>
      )}
      <div
        className={styles.rail}
        ref={viewport}
        tabIndex={0}
        role="region"
        aria-label="Browse Instagram reels"
        onScroll={({ currentTarget }) => {
          const { scrollTop, clientHeight } = currentTarget;
          if (clientHeight)
            setActive(
              Math.max(
                0,
                Math.min(
                  reels.length - 1,
                  Math.round(scrollTop / clientHeight),
                ),
              ),
            );
        }}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (["ArrowUp", "ArrowDown"].includes(event.key)) {
            event.preventDefault();
            moveTo(active + (event.key === "ArrowUp" ? -1 : 1));
          }
        }}
      >
        {reels.map((reel, index) => (
          <article
            key={reel.id}
            className={styles.slide}
            aria-hidden={index !== active ? true : undefined}
            inert={index !== active}
          >
            <div className={styles.mat}>
              {/* Removing the previous iframe stops playback without a player API. */}
              {index === active ? (
                <InstagramReelEmbed url={reel.instagram_url} videoOnly />
              ) : (
                <div className={styles.videoOnly} aria-hidden="true" />
              )}
              <Image
                className={styles.bloom}
                src="/footer/crochet-pink-bloom.png"
                alt=""
                width={76}
                height={76}
                sizes="(max-width: 480px) 52px, 76px"
                draggable={false}
              />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
