"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import type { TourStep } from "./data";
import styles from "./onboarding.module.css";

interface OnboardingTourProps {
  step: TourStep;
  index: number;
  total: number;
  reduced: boolean;
  children: ReactNode;
}

interface Spotlight {
  x: number;
  y: number;
  width: number;
  height: number;
  panelAbove: boolean;
}

export default function OnboardingTour({
  step,
  index,
  total,
  reduced,
  children,
}: OnboardingTourProps) {
  const pathname = usePathname();
  const [spotlight, setSpotlight] = useState<Spotlight | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let target: HTMLElement | undefined;
    let frame: number;
    const timeout = window.setTimeout(() => setUnavailable(true), 5500);

    const resize = new ResizeObserver(scheduleMeasure);
    const elements = new MutationObserver(scheduleMeasure);

    function measure() {
      const next =
        pathname === step.route
          ? [...document.querySelectorAll<HTMLElement>(step.target)].find(
              (element) => element.getClientRects().length > 0,
            )
          : undefined;
      if (target !== next) {
        resize.disconnect();
        target = next;
        if (target) {
          resize.observe(target);
          resize.observe(document.body);
          const rect = target.getBoundingClientRect();
          if (rect.top < 0 || rect.bottom > window.innerHeight) {
            target.scrollIntoView({ block: "center", behavior: "instant" });
          }
        }
      }
      if (!target) {
        setSpotlight(null);
        return;
      }

      const { left, right, top, bottom } = target.getBoundingClientRect();
      const x = Math.max(0, Math.round(left - 6));
      const y = Math.max(0, Math.round(top - 6));
      const width = Math.max(
        0,
        Math.min(window.innerWidth, Math.round(right + 6)) - x,
      );
      const height = Math.max(
        0,
        Math.min(window.innerHeight, Math.round(bottom + 6)) - y,
      );
      const panelAbove = (top + bottom) / 2 > window.innerHeight / 2;
      setSpotlight((previous) =>
        previous?.x === x &&
        previous.y === y &&
        previous.width === width &&
        previous.height === height &&
        previous.panelAbove === panelAbove
          ? previous
          : { x, y, width, height, panelAbove },
      );
    }

    function scheduleMeasure() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    }

    elements.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", scheduleMeasure);
    window.addEventListener("scroll", scheduleMeasure, {
      capture: true,
      passive: true,
    });
    scheduleMeasure();

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timeout);
      resize.disconnect();
      elements.disconnect();
      window.removeEventListener("resize", scheduleMeasure);
      window.removeEventListener("scroll", scheduleMeasure, true);
    };
  }, [pathname, step]);

  const visible = spotlight?.width && spotlight.height ? spotlight : null;

  return (
    <>
      {visible ? (
        <motion.div
          aria-hidden="true"
          className={styles.spotlight}
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduced ? 0 : 0.22 }}
          style={{
            left: visible.x,
            top: visible.y,
            width: visible.width,
            height: visible.height,
          }}
        />
      ) : (
        <div aria-hidden="true" className={styles.tourDim} />
      )}
      <motion.div
        className={styles.tourPanel}
        data-placement={
          visible ? (visible.panelAbove ? "above" : "below") : "center"
        }
        initial={reduced ? false : { opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: reduced ? 0 : 0.24 }}
      >
        <p className={styles.stepCount} role="status">
          Tour {index + 1} of {total}
        </p>
        <h2 className={`loubag-font ${styles.tourTitle}`}>{step.title}</h2>
        <p className={styles.tourDescription}>{step.description}</p>
        {!visible && (
          <p className={styles.hint} role="status">
            {unavailable
              ? "This control is unavailable here. You can continue the tour."
              : "Finding this part of the shop…"}
          </p>
        )}
        {children}
      </motion.div>
    </>
  );
}
