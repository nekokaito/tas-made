"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";
import styles from "@/components/custom-order/custom-order.module.css";

interface NotebookOpeningProps {
  children: ReactNode;
}

export default function NotebookOpening({ children }: NotebookOpeningProps) {
  const notebookRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const notebook = notebookRef.current;
    const cover = coverRef.current;
    if (!notebook || !cover) return;

    const pages = [`.${styles.titleFrame}`, `.${styles.notebookContent}`];
    const media = gsap.matchMedia();
    media.add(
      "(prefers-reduced-motion: no-preference)",
      () => {
        const stacked = window.matchMedia("(max-width: 860px)").matches;
        const closedCover = stacked
          ? { rotationX: 0 }
          : { rotationY: 179, scaleX: 1.7 };
        const openCover = stacked
          ? { rotationX: 88 }
          : { rotationY: 0, scaleX: 1 };

        gsap
          .timeline()
          .set(cover, {
            ...closedCover,
            autoAlpha: 1,
            transformOrigin: stacked ? "center top" : "right center",
            transformPerspective: 1200,
          })
          .from(
            notebook,
            { y: 12, opacity: 0, duration: 0.24, ease: "power2.out" },
            0,
          )
          .from(pages, { opacity: 0, duration: 0.48, ease: "power1.out" }, 0.3)
          .to(
            cover,
            { ...openCover, duration: 0.82, ease: "power2.inOut" },
            0.12,
          )
          .to(cover, { autoAlpha: 0, duration: 0.22 }, 0.72)
          .set(cover, { clearProps: "all" })
          .set(notebook, { clearProps: "transform,opacity" })
          .set(pages, { clearProps: "opacity" });
      },
      notebook,
    );

    return () => media.revert();
  }, []);

  return (
    <div ref={notebookRef} className={styles.notebook}>
      {children}
      <div ref={coverRef} className={styles.bookCover} aria-hidden="true" />
    </div>
  );
}
