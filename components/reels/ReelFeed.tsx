"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PublishedReel } from "@/types/reel";
import InstagramReelEmbed from "./InstagramReelEmbed";
import ReelMat from "./ReelMat";
import styles from "./reels.module.css";

interface ReelFeedProps {
  reels: PublishedReel[];
}

const scrollSettleDelay = 150;

export default function ReelFeed({ reels }: ReelFeedProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const settleTimer = useRef<number | undefined>(undefined);
  const [active, setActive] = useState(0);
  const [playerIndex, setPlayerIndex] = useState<number | null>(0);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => () => window.clearTimeout(settleTimer.current), []);

  function selectVisibleReel(rail: HTMLDivElement) {
    const { scrollTop, clientHeight } = rail;
    if (!clientHeight) return;
    const index = Math.max(
      0,
      Math.min(reels.length - 1, Math.round(scrollTop / clientHeight)),
    );

    setActive(index);
    window.clearTimeout(settleTimer.current);
    if (playerIndex === index) return;

    // Stop the outgoing reel and let scroll snapping settle before loading another.
    setPlayerIndex(null);
    settleTimer.current = window.setTimeout(
      () => setPlayerIndex(index),
      scrollSettleDelay,
    );
  }

  function moveTo(index: number) {
    const rail = viewport.current;
    if (!rail || index < 0 || index >= reels.length) return;
    rail.scrollTo({ top: index * rail.clientHeight });
  }

  return (
    <div className={styles.viewer}>
      <h1 className="sr-only">Reels</h1>
      <div className={styles.controls} aria-label="Reel controls" role="group">
        {reels.length > 1 && (
          <>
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
          </>
        )}
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Reload reel"
          disabled={playerIndex === null}
          onClick={() => setReloadCount((count) => count + 1)}
        >
          <RotateCcw aria-hidden="true" />
        </Button>
      </div>
      <div
        className={styles.rail}
        ref={viewport}
        tabIndex={0}
        role="region"
        aria-label="Browse Instagram reels"
        onScroll={({ currentTarget }) => selectVisibleReel(currentTarget)}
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
            <ReelMat>
              {index === active && index === playerIndex ? (
                <InstagramReelEmbed
                  key={`${reel.instagram_url}:${reloadCount}`}
                  url={reel.instagram_url}
                  videoOnly
                />
              ) : (
                <div className={styles.videoOnly} aria-hidden="true" />
              )}
            </ReelMat>
          </article>
        ))}
      </div>
    </div>
  );
}
