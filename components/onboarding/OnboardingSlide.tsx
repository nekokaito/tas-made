"use client";

import { Fragment } from "react";
import { motion } from "framer-motion";
import OnboardingArt from "./OnboardingArt";
import { guideSteps } from "./data";
import styles from "./onboarding.module.css";

interface OnboardingSlideProps {
  index: number | null;
  reduced: boolean;
}

const welcome = {
  title: "Welcome to TasMade.",
  description: "A little handmade happiness, made just for you.",
  art: "welcome",
} as const;

export default function OnboardingSlide({
  index,
  reduced,
}: OnboardingSlideProps) {
  const step = index === null ? welcome : guideSteps[index];
  const hint = "hint" in step ? step.hint : undefined;
  const words = step.title.split(" ");

  return (
    <motion.div
      className={styles.slide}
      initial={reduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? { opacity: 1 } : { opacity: 0, y: -9 }}
      transition={{ duration: reduced ? 0 : 0.24 }}
    >
      <OnboardingArt art={step.art} reduced={reduced} />
      <h2 className={`loubag-font ${styles.title}`} aria-label={step.title}>
        {words.map((word, position) => (
          <Fragment key={position}>
            {position > 0 && " "}
            <span className={styles.word} aria-hidden="true">
              <motion.span
                initial={reduced ? false : { y: "105%", opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{
                  duration: reduced ? 0 : 0.46,
                  delay: reduced
                    ? 0
                    : (index === null ? 0.3 : 0.04) + position * 0.047,
                }}
              >
                {word}
              </motion.span>
            </span>
          </Fragment>
        ))}
      </h2>
      <motion.p
        className={styles.description}
        initial={reduced ? false : { opacity: 0, y: 7 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: reduced ? 0 : 0.42,
          delay: reduced ? 0 : index === null ? 0.64 : 0.18,
        }}
      >
        {step.description}
      </motion.p>
      {hint && <p className={styles.hint}>{hint}</p>}
    </motion.div>
  );
}
