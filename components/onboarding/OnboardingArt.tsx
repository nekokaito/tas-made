"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { Heart, ShoppingBag, Sparkles } from "lucide-react";
import { statuses } from "@/components/orders/data";
import type { GuideArt } from "./data";
import styles from "./onboarding.module.css";

interface OnboardingArtProps {
  art: GuideArt;
  reduced: boolean;
}

const welcomeFlowers = [
  "/footer/crochet-pink-bloom.png",
  "/footer/crochet-lavender-stems.png",
];
const products = ["scarf", "plushie", "bag"];
const outcomes = [statuses.completed.title, statuses.not_completed.title];

export default function OnboardingArt({ art, reduced }: OnboardingArtProps) {
  const float = (index: number) =>
    reduced ? undefined : { y: [0, -7 - index * 2, 0] };
  const breeze = (index: number) => ({
    duration: 3.6 + index * 0.4,
    delay: index * 0.18,
    ease: "easeInOut" as const,
    repeat: Infinity,
  });
  const pop = { type: "spring" as const, stiffness: 235, damping: 15 };

  return (
    <div
      className={styles.art}
      data-art={art}
      aria-hidden={art === "orders" ? undefined : true}
    >
      {art === "welcome" && (
        <>
          {welcomeFlowers.map((src, index) => (
            <motion.span
              key={src}
              className={styles.welcomeFlower}
              animate={float(index)}
              transition={breeze(index)}
            >
              <Image src={src} alt="" fill sizes="110px" />
            </motion.span>
          ))}
          <motion.div
            className={styles.logo}
            initial={reduced ? false : { scale: 0.86, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{
              duration: reduced ? 0 : 0.85,
              delay: reduced ? 0 : 0.12,
            }}
          >
            <Image src="/tas-logo.png" alt="" fill sizes="112px" />
          </motion.div>
        </>
      )}
      {art === "collection" &&
        products.map((product, index) => (
          <motion.div
            key={product}
            className={styles.product}
            initial={reduced ? false : { y: 19, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{
              duration: reduced ? 0 : 0.42,
              delay: reduced ? 0 : index * 0.13,
            }}
          >
            <motion.div
              className={styles.artImage}
              animate={float(index)}
              transition={breeze(index)}
            >
              <Image
                src={`/home/collection/${product}.png`}
                alt=""
                fill
                sizes="112px"
              />
            </motion.div>
          </motion.div>
        ))}
      {art === "thread" && (
        <svg className={styles.thread} viewBox="0 0 270 145" fill="none">
          <motion.path
            d="M8 124c34 15 51-19 25-21-37-2-2 44 38 22 15-8 32-23 22-48C71 22 123 10 137 49c18-43 70-17 51 21-13 27-42 35-53 52-7-14-42-35-42-50m42 50c25 14 65 12 89-4 10-7 15-16 33-14"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={reduced ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: reduced ? 0 : 1.3, ease: "easeInOut" }}
          />
        </svg>
      )}
      {(art === "heart" || art === "celebration") && (
        <>
          {art === "celebration" && (
            <svg
              className={styles.celebrationThread}
              viewBox="0 0 315 110"
              fill="none"
            >
              <motion.path
                d="M3 81c21-2 40-36 61-27 17 7-14 31-25 18-13-15 17-34 42-31m151 34c21-22 47-34 55-22 12 18-33 28-33 7 0-16 31-23 58-15"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                initial={reduced ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: reduced ? 0 : 1 }}
              />
            </svg>
          )}
          <motion.div
            className={styles.heart}
            initial={reduced ? false : { scale: 0.56, rotate: -12 }}
            animate={{ scale: 1, rotate: -7 }}
            transition={reduced ? { duration: 0 } : pop}
          >
            {art === "heart" ? (
              <Heart size={59} strokeWidth={1.35} />
            ) : (
              <Sparkles size={55} strokeWidth={1.3} />
            )}
          </motion.div>
          {Array.from({ length: 6 }, (_, index) => (
            <motion.span
              className={styles.particle}
              key={index}
              animate={float(index)}
              transition={breeze(index)}
            >
              {index % 2 === 0 ? <Heart size={15} /> : <Sparkles size={15} />}
            </motion.span>
          ))}
        </>
      )}
      {art === "bag" && (
        <div className={styles.bagArt}>
          <motion.div
            className={styles.parcel}
            initial={
              reduced ? false : { y: -43, scale: 0.83, rotate: -12, opacity: 0 }
            }
            animate={
              reduced
                ? { y: -25, opacity: 1 }
                : {
                    y: [-43, -27, 11, 26],
                    scale: [0.83, 1, 1, 0.75],
                    rotate: [-12, -4, 0, 0],
                    opacity: [0, 1, 1, 0],
                  }
            }
            transition={
              reduced ? { duration: 0 } : { duration: 0.94, ease: "easeInOut" }
            }
          >
            <Image
              src="/home/collection/plushie.png"
              alt=""
              fill
              sizes="42px"
            />
          </motion.div>
          <ShoppingBag className={styles.bag} size={83} strokeWidth={1.1} />
        </div>
      )}
      {art === "orders" && (
        <div
          className={styles.orderArt}
          aria-label="An order starts pending and may be completed or not completed"
          role="img"
        >
          <span className={styles.orderPending}>{statuses.pending.title}</span>
          <svg
            className={styles.branches}
            viewBox="0 0 240 38"
            fill="none"
            aria-hidden="true"
          >
            <motion.path
              d="M120 1v13M49 37V22c0-5 3-8 8-8h126c5 0 8 3 8 8v15"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              initial={reduced ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: reduced ? 0 : 0.62 }}
            />
          </svg>
          <div className={styles.orderOutcomes}>
            {outcomes.map((status, index) => (
              <motion.span
                key={status}
                initial={reduced ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: reduced ? 0 : 0.52 + index * 0.12 }}
              >
                {status}
              </motion.span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
