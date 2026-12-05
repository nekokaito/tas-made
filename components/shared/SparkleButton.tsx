"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { gsap } from "gsap";
import styles from "./sparkle-button.module.css";

type SparkleButtonProps = {
  className: string;
  children: ReactNode;
  animateOnView?: boolean;
} & (
  | { href: string; disabled?: never; onClick?: never }
  | { href?: never; disabled?: boolean; onClick?: () => void }
);

export default function SparkleButton({
  className,
  children,
  animateOnView = false,
  href,
  disabled,
  onClick,
}: SparkleButtonProps) {
  const sparkleRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const sparkle = sparkleRef.current;
    if (!sparkle) return;

    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const timeline = gsap
        .timeline({
          delay: 0.35,
          repeat: 1,
          repeatDelay: 1.6,
          paused: animateOnView,
        })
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

      if (!animateOnView) return;

      const observer = new IntersectionObserver(([entry]) => {
        if (!entry?.isIntersecting) return;
        timeline.play();
        observer.disconnect();
      });
      observer.observe(sparkle);
      return () => observer.disconnect();
    });
    return () => media.revert();
  }, [animateOnView]);

  const buttonClassName = `${className} ${styles.button}`;
  const content = (
    <>
      <span ref={sparkleRef} className={styles.sparkle} aria-hidden="true">
        <span data-button-star />
        <span data-button-star />
        <span data-button-star />
      </span>
      {children}
    </>
  );

  if (href !== undefined) {
    return (
      <Link href={href} className={buttonClassName}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      className={buttonClassName}
      disabled={disabled}
      onClick={onClick}
    >
      {content}
    </button>
  );
}
