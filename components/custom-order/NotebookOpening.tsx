"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";
import { playSoundEffect } from "@/lib/sound-effects";
import styles from "@/components/custom-order/custom-order.module.css";

interface NotebookOpeningProps {
  children: ReactNode;
}

export default function NotebookOpening({ children }: NotebookOpeningProps) {
  const notebookRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const playedOpening = useRef(false);

  useLayoutEffect(() => {
    const notebook = notebookRef.current;
    const cover = coverRef.current;
    if (!notebook || !cover) return;

    const playOpening = () => {
      if (playedOpening.current) return;
      playedOpening.current = true;
      void playSoundEffect("paper");
    };

    const media = gsap.matchMedia();
    media.add(
      {
        motion: "(prefers-reduced-motion: no-preference)",
        reducedMotion: "(prefers-reduced-motion: reduce)",
      },
      ({ conditions }) => {
        if (conditions?.reducedMotion) {
          playOpening();
          return;
        }
        const stacked = window.matchMedia("(max-width: 860px)").matches;
        const closedCover = stacked ? { rotationX: 0 } : { rotationY: 0 };
        const openCover = stacked
          ? { rotationX: 88 }
          : { rotationY: -180, scaleX: 37 / 63 };
        const revealPages = () => {
          delete notebook.dataset.opening;
        };

        notebook.dataset.opening = "true";

        gsap
          .timeline()
          .set(notebook, { "--notebook-content-opacity": 0 })
          .set(cover, {
            ...closedCover,
            autoAlpha: 1,
            transformOrigin: stacked ? "center top" : "left center",
            transformPerspective: stacked ? 1200 : 4800,
          })
          .from(
            notebook,
            { y: 12, opacity: 0, duration: 0.24, ease: "power2.out" },
            0,
          )
          .to(
            cover,
            { ...openCover, duration: 0.82, ease: "power2.inOut" },
            0.12,
          )
          .call(playOpening, [], 0.12)
          .call(revealPages)
          .set(cover, { clearProps: "all" })
          .set(notebook, { clearProps: "transform,opacity" })
          .to(notebook, {
            "--notebook-content-opacity": 1,
            duration: 0.4,
            ease: "power1.out",
          })
          .set(notebook, { clearProps: "--notebook-content-opacity" });

        return revealPages;
      },
      notebook,
    );

    return () => media.revert();
  }, []);

  return (
    <div ref={notebookRef} className={styles.notebook}>
      {children}
      <div ref={coverRef} className={styles.bookCover} aria-hidden="true">
        <div className={styles.bookCoverFace} />
        <div className={styles.bookCoverLining} />
      </div>
    </div>
  );
}
