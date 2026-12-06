"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import styles from "./graph-paper-backdrop.module.css";

interface GraphPaperBackdropProps {
  variant: "hero" | "reviews";
}

const depths = [-1, 0.55, 1.2];

export default function GraphPaperBackdrop({
  variant,
}: GraphPaperBackdropProps) {
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = layerRef.current;
    const section = layer?.parentElement;
    if (!layer || !section) return;

    const media = gsap.matchMedia();
    media.add(
      {
        motion: "(prefers-reduced-motion: no-preference)",
        pointer: "(hover: hover) and (pointer: fine)",
      },
      ({ conditions }) => {
        if (!conditions?.motion) return;

        const papers = gsap.utils.toArray<HTMLElement>(
          `.${styles.paper}`,
          layer,
        );
        const sheets = gsap.utils.toArray<HTMLElement>(
          `.${styles.sheet}`,
          layer,
        );
        const entrance = gsap.from(layer, {
          opacity: 0,
          y: 28,
          duration: 1.1,
          ease: "power2.out",
          paused: true,
        });
        const drifts = sheets.map((sheet, index) =>
          gsap.to(sheet, {
            y: index === 1 ? 18 : -17,
            rotation: index === 0 ? "-=4" : "+=4",
            duration: 4.6 + index * 1.25,
            repeat: -1,
            yoyo: true,
            ease: "sine.inOut",
            paused: true,
          }),
        );
        const axes = { duration: 0.85, ease: "power3.out" };
        const movers = conditions.pointer
          ? papers.map((paper) => ({
              x: gsap.quickTo(paper, "x", axes),
              y: gsap.quickTo(paper, "y", axes),
              rotation: gsap.quickTo(paper, "rotation", axes),
            }))
          : [];

        const movePapers = (x: number, y: number) => {
          movers.forEach((move, index) => {
            const depth = depths[index];
            move.x(x * 47 * depth);
            move.y(y * 33 * depth);
            move.rotation(x * 7 * depth);
          });
        };
        let pointerFrame = 0;
        let pointerX = 0;
        let pointerY = 0;
        const followMouse = (event: PointerEvent) => {
          if (event.pointerType !== "mouse") return;
          pointerX = event.clientX;
          pointerY = event.clientY;
          if (pointerFrame) return;
          pointerFrame = requestAnimationFrame(() => {
            pointerFrame = 0;
            const bounds = section.getBoundingClientRect();
            const x = (pointerX - bounds.left) / bounds.width;
            const y = (pointerY - bounds.top) / bounds.height;
            movePapers(x * 2 - 1, y * 2 - 1);
          });
        };
        const cancelPointerFrame = () => {
          cancelAnimationFrame(pointerFrame);
          pointerFrame = 0;
        };
        const resetPapers = () => {
          cancelPointerFrame();
          movePapers(0, 0);
        };

        let inView = false;
        const updatePlayback = () => {
          const playing = inView && !document.hidden;
          entrance.paused(!playing);
          drifts.forEach((drift) => drift.paused(!playing));
        };
        const observer = new IntersectionObserver(([entry]) => {
          inView = entry.isIntersecting;
          updatePlayback();
        });
        observer.observe(section);
        document.addEventListener("visibilitychange", updatePlayback);
        if (movers.length) {
          section.addEventListener("pointermove", followMouse);
          section.addEventListener("pointerleave", resetPapers);
        }

        return () => {
          cancelPointerFrame();
          observer.disconnect();
          document.removeEventListener("visibilitychange", updatePlayback);
          section.removeEventListener("pointermove", followMouse);
          section.removeEventListener("pointerleave", resetPapers);
        };
      },
      layer,
    );
    return () => media.revert();
  }, []);

  return (
    <div
      ref={layerRef}
      className={`${styles.layer} ${styles[variant]}`}
      aria-hidden="true"
    >
      {depths.map((depth) => (
        <div className={styles.paper} key={depth}>
          <div className={styles.sheet} />
        </div>
      ))}
    </div>
  );
}
