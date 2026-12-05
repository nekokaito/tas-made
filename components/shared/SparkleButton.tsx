"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";
import styles from "./sparkle-button.module.css";

interface SparkleButtonProps {
  className: string;
  children: ReactNode;
  disabled?: boolean;
  onClick?: () => void;
}

export default function SparkleButton({
  className,
  children,
  disabled,
  onClick,
}: SparkleButtonProps) {
  const sparkleRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const sparkle = sparkleRef.current;
    if (!sparkle) return;

    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap
        .timeline({ delay: 0.35, repeat: 1, repeatDelay: 1.6 })
        .fromTo(
          sparkle,
          { "--shine-position": "-100%" },
          { "--shine-position": "200%", duration: 1.2, ease: "power2.inOut" },
          0,
        )
        .fromTo(
          sparkle.children,
          { opacity: 0.35, scale: 0.75 },
          {
            opacity: 1,
            scale: 1.3,
            duration: 0.36,
            stagger: 0.13,
            repeat: 1,
            yoyo: true,
          },
          0.12,
        );
    });
    return () => media.revert();
  }, []);

  return (
    <button
      type="button"
      className={`${className} ${styles.button}`}
      disabled={disabled}
      onClick={onClick}
    >
      <span ref={sparkleRef} className={styles.sparkle} aria-hidden="true">
        <span data-button-star />
        <span data-button-star />
        <span data-button-star />
      </span>
      {children}
    </button>
  );
}
