"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import styles from "./reels.module.css";

interface InstagramReelEmbedProps {
  url: string;
  active?: boolean;
  videoOnly?: boolean;
}

const subscribeToHydration = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export default function InstagramReelEmbed({
  url,
  active = true,
  videoOnly = false,
}: InstagramReelEmbedProps) {
  // Mount after hydration so a fast iframe load always reaches React's handler.
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    getClientSnapshot,
    getServerSnapshot,
  );
  const [state, setState] = useState<"loading" | "loaded" | "unavailable">(
    "loading",
  );

  useEffect(() => {
    if (!hydrated || state !== "loading") return;
    const timer = window.setTimeout(() => setState("unavailable"), 12000);
    return () => window.clearTimeout(timer);
  }, [hydrated, state]);

  return (
    <div
      className={
        videoOnly ? `${styles.embed} ${styles.videoOnly}` : styles.embed
      }
    >
      {state === "loading" && (
        <div className={styles.skeleton} role={active ? "status" : undefined}>
          <span className="sr-only">Loading Instagram reel</span>
        </div>
      )}
      {state === "unavailable" ? (
        <p className={styles.unavailable} role="status">
          {videoOnly
            ? "Reel unavailable."
            : "The embed couldn't load. Watch it on Instagram below."}
        </p>
      ) : hydrated ? (
        <iframe
          className={state === "loaded" ? styles.frame : styles.pendingFrame}
          title="Instagram Reel"
          src={`${url}embed/`}
          tabIndex={active && state === "loaded" ? 0 : -1}
          allowFullScreen
          onLoad={() => setState("loaded")}
          onError={() => setState("unavailable")}
        />
      ) : null}
    </div>
  );
}
