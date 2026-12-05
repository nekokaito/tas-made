"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { PackageSearch, Scissors } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import CounterInterior from "@/components/home/CounterInterior";
import styles from "./crochet-counter.module.css";

const keepers = [
  {
    id: "boy",
    action: "Explore Products",
    href: "/products",
    words: "Looking for something cute? Let me show you around!",
    icon: PackageSearch,
  },
  {
    id: "girl",
    action: "Request Custom Order",
    href: "/custom-order",
    words: "Have something special in mind? Let's make it together!",
    icon: Scissors,
  },
] as const;

export default function CrochetCounter() {
  const scene = useRef<HTMLElement>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [speaking, setSpeaking] = useState<string | null>(null);
  const [ringing, setRinging] = useState(false);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add(
      {
        motion: "(prefers-reduced-motion: no-preference)",
        desktop: "(min-width: 768px)",
      },
      (context) => {
        if (!context.conditions?.motion) return;
        const desktop = context.conditions.desktop;
        const ambient = gsap
          .timeline({ paused: true, repeat: -1, yoyo: true })
          .to(
            "[data-breathe]",
            { y: -2, duration: 3, stagger: 0.45, ease: "sine.inOut" },
            0,
          )
          .to(
            "[data-lamp]",
            { rotation: 2, duration: 4, ease: "sine.inOut" },
            0,
          )
          .to("[data-light], [data-twinkle]", { opacity: 0.55, duration: 3 }, 0)
          .to("[data-vine], [data-yarn]", { x: 1.2, duration: 4 }, 0);
        let visible = false;
        let ready = false;
        const sync = () => {
          ambient.paused(!(visible && ready));
        };
        ScrollTrigger.create({
          trigger: scene.current,
          start: "top bottom",
          end: "bottom top",
          onToggle: (self) => {
            visible = self.isActive;
            sync();
          },
          onRefresh: (self) => {
            visible = self.isActive;
            sync();
          },
        });
        const reveal = gsap.timeline({
          scrollTrigger: {
            trigger: scene.current,
            start: "top 98%",
            end: desktop ? "center 54%" : "center 66%",
            scrub: true,
          },
          onUpdate() {
            ready = this.progress() >= 0.7;
            sync();
          },
        });
        reveal
          .from("[data-wall]", { opacity: 0.25, duration: 0.12 }, 0)
          .from("[data-counter]", { y: desktop ? 32 : 12, duration: 0.14 }, 0)
          .from(
            "[data-awning]",
            { scaleY: 0.12, transformOrigin: "top", duration: 0.22 },
            0.1,
          )
          .from(
            "[data-shelf], [data-vine]",
            { opacity: 0, y: -8, stagger: 0.016, duration: 0.13 },
            0.12,
          )
          .from(
            "[data-lamp]",
            {
              y: -24,
              rotation: -9,
              opacity: 0,
              stagger: 0.035,
              duration: 0.23,
              ease: "back.out(1.4)",
            },
            0.14,
          )
          .from(
            "[data-shelf-bag]",
            {
              scale: 0.65,
              rotation: -12,
              transformOrigin: "50% 100%",
              duration: 0.21,
              ease: "back.out(1.6)",
            },
            0.23,
          )
          .from(
            "[data-sign]",
            { y: -18, opacity: 0, ease: "back.out(1.4)", duration: 0.18 },
            0.17,
          )
          .from(
            "[data-portrait]",
            {
              yPercent: 35,
              opacity: 0,
              stagger: 0.055,
              duration: 0.18,
              ease: "back.out(1.3)",
            },
            0.3,
          )
          .from(
            "[data-prop], [data-twinkle]",
            { opacity: 0, stagger: 0.02, duration: 0.12 },
            0.41,
          )
          .from(
            "[data-action]",
            { y: 10, opacity: 0, stagger: 0.045, duration: 0.14 },
            0.5,
          )
          .from(
            "[data-action] svg",
            {
              scale: 0.65,
              rotation: -18,
              stagger: 0.045,
              ease: "back.out(2)",
              duration: 0.17,
            },
            0.54,
          )
          .fromTo(
            "[data-action]",
            { "--shine": "-100%" },
            { "--shine": "200%", stagger: 0.045, duration: 0.22 },
            0.64,
          )
          .fromTo(
            "[data-greeting]",
            { opacity: 0 },
            { opacity: 1, duration: 0.08 },
            0.56,
          )
          .to("[data-greeting]", { opacity: 0, duration: 0.16 }, 0.84);
      },
      scene,
    );
    return () => {
      media.revert();
      clearTimeout(timeout.current);
    };
  }, []);

  function ring() {
    setRinging(true);
    clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setRinging(false), 2100);
  }

  return (
    <section
      ref={scene}
      aria-labelledby="counter-heading"
      className={styles.scene}
    >
      <CounterInterior />
      <h2
        id="counter-heading"
        data-sign=""
        className={`${styles.sign} loubag-font`}
      >
        The Little Crochet Counter<small>AT TAS MADE</small>
      </h2>
      <div data-counter="" className={styles.counter}>
        <span className={styles.cloth} />
      </div>
      {keepers.map(({ id, words, action, href, icon: Icon }) => (
        <div
          key={id}
          className={styles.keeper}
          data-side={id}
          data-speaking={speaking === id}
        >
          <button
            type="button"
            data-portrait=""
            className={styles.portrait}
            aria-label={`Talk to the ${id === "boy" ? "product" : "custom order"} shopkeeper`}
            aria-controls={`greeting-${id}`}
            aria-expanded={speaking === id}
            onClick={() => setSpeaking(speaking === id ? null : id)}
          >
            <span data-breathe="">
              <Image
                src={`/home/counter/${id}.webp`}
                width={500}
                height={520}
                sizes="(max-width: 600px) 36vw, 230px"
                alt=""
              />
            </span>
          </button>
          <span
            id={`greeting-${id}`}
            className={styles.bubble}
            data-greeting=""
          >
            {words}
          </span>
          <span className={styles.twinkle} data-twinkle="" aria-hidden="true">
            {id === "boy" ? "✧" : "♡"}
          </span>
          <Link data-action="" className={styles.action} href={href}>
            <Icon aria-hidden="true" size={17} />
            {action}
          </Link>
        </div>
      ))}
      <Image
        data-prop=""
        className={styles.cat}
        src="/home/counter/sleeping-cat.svg"
        width={130}
        height={62}
        alt="A sleeping crochet cat"
      />
      <Image
        data-prop=""
        className={styles.flowers}
        src="/footer/crochet-pink-cluster.png"
        width={95}
        height={120}
        alt=""
      />
      <button
        data-prop=""
        type="button"
        className={styles.bell}
        aria-label="Ring the service bell"
        data-ringing={ringing}
        onClick={ring}
      >
        <span aria-hidden="true" />
      </button>
      <span role="status" className={styles.message}>
        {ringing ? "✧ Welcome to Tas Made!" : ""}
      </span>
    </section>
  );
}
