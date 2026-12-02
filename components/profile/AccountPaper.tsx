"use client";

import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import styles from "./account-paper.module.css";

interface AccountPaperProps {
  children: ReactNode;
}

const paperLayers = [1, 2, 3, 4, 5, 6];

export default function AccountPaper({ children }: AccountPaperProps) {
  const stack = useRef<HTMLElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = stack.current;
    const front = sheet.current;
    if (!section || !front) return;

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add(
      "(prefers-reduced-motion: no-preference)",
      () => {
        const papers = section.querySelectorAll(`.${styles.paper}`);
        gsap
          .timeline({
            scrollTrigger: { trigger: section, start: "top 90%", once: true },
          })
          .from(
            front,
            { y: 16, opacity: 0.55, duration: 0.6, ease: "power2.out" },
            0,
          )
          .from(
            papers,
            {
              x: (index) => (index % 2 === 0 ? 94 : -94),
              y: 16,
              rotation: 0,
              opacity: 0,
              duration: 0.85,
              stagger: 0.08,
              ease: "back.out(1.2)",
            },
            0.14,
          );
      },
      section,
    );
    return () => media.revert();
  }, []);

  return (
    <section ref={stack} className={styles.stack} aria-label="Your profile">
      <div className={styles.fan} aria-hidden="true">
        {paperLayers.map((layer) => (
          <span className={styles.paper} key={layer} />
        ))}
      </div>
      <div ref={sheet} className={styles.sheet}>
        {children}
      </div>
    </section>
  );
}
