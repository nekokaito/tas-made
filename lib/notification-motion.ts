import type { MotionProps, TargetAndTransition } from "framer-motion";

export function notificationSweepExit(index: number): TargetAndTransition {
  return {
    opacity: 0,
    x: 24,
    height: 0,
    overflow: "hidden",
    transition: { delay: index * 0.035, duration: 0.3, ease: "easeInOut" },
  };
}

export const notificationEmptyMotion: MotionProps = {
  initial: { height: 0, opacity: 0 },
  animate: { height: "auto", opacity: 1 },
  transition: { delay: 0.15, duration: 0.24 },
};
