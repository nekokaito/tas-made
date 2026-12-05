"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type TouchEvent,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Volume2, VolumeX, X } from "lucide-react";
import SparkleButton from "@/components/shared/SparkleButton";
import type { OnboardingResult } from "@/lib/onboarding";
import OnboardingSlide from "./OnboardingSlide";
import OnboardingTour from "./OnboardingTour";
import { guideSteps, tourSteps } from "./data";
import { useWelcomeSound } from "./useWelcomeSound";
import styles from "./onboarding.module.css";

interface OnboardingDialogProps {
  onPresented: () => void;
  onUnmount: () => void;
  onClosed: (result: OnboardingResult) => void;
  onTourStart: () => void;
}

interface Exit {
  result: OnboardingResult;
  destination?: string;
}

const buttonSpring = { type: "spring" as const, stiffness: 380, damping: 23 };

export default function OnboardingDialog({
  onPresented,
  onUnmount,
  onClosed,
  onTourStart,
}: OnboardingDialogProps) {
  const [phase, setPhase] = useState<"welcome" | "guide" | "tour">("welcome");
  const [index, setIndex] = useState(0);
  const [exit, setExit] = useState<Exit | null>(null);
  const originalPage = useRef<string>(null);
  const opener = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const swipe = useRef<{ x: number; y: number }>(null);
  const pathname = usePathname();
  const router = useRouter();
  const reduced = useReducedMotion() ?? false;
  const sound = useWelcomeSound();
  const onLastGuide = index === guideSteps.length - 1;
  const onLastTour = index === tourSteps.length - 1;
  const locked = exit !== null;

  useEffect(() => {
    onPresented();
    return onUnmount;
  }, [onPresented, onUnmount]);

  function showTourStep(next: number) {
    setIndex(next);
    const route = tourSteps[next].route;
    if (pathname !== route) router.replace(route);
  }

  function startTour() {
    originalPage.current =
      window.location.pathname + window.location.search + window.location.hash;
    onTourStart();
    setPhase("tour");
    showTourStep(0);
  }

  function finish(result?: OnboardingResult, destination?: string) {
    if (locked) return;
    sound.stop();
    setExit({
      result: result ?? (phase === "tour" ? "completed" : "dismissed"),
      destination: destination ?? originalPage.current ?? undefined,
    });
  }

  function move(direction: -1 | 1) {
    if (locked) return;
    if (phase === "welcome") {
      if (direction === 1) setPhase("guide");
      return;
    }
    const next = index + direction;
    if (
      next < 0 ||
      next >= (phase === "tour" ? tourSteps.length : guideSteps.length)
    )
      return;
    if (phase === "tour") showTourStep(next);
    else setIndex(next);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    }
  }

  function onTouchEnd(event: TouchEvent) {
    const start = swipe.current;
    const touch = event.changedTouches[0];
    swipe.current = null;
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    if (
      Math.abs(dx) >= 48 &&
      Math.abs(dx) > Math.abs(touch.clientY - start.y) * 1.5
    ) {
      move(dx < 0 ? 1 : -1);
    }
  }

  const iconControls = (
    <div className={styles.tools}>
      <button
        type="button"
        className={styles.iconButton}
        aria-label={
          sound.unavailable ? "Welcome sound unavailable" : "Mute welcome sound"
        }
        aria-pressed={sound.muted}
        title={
          sound.unavailable
            ? "Welcome sound unavailable"
            : sound.muted
              ? "Unmute welcome sound"
              : "Mute welcome sound"
        }
        disabled={sound.unavailable || exit !== null}
        data-onboarding-silent
        onClick={sound.toggle}
      >
        {sound.muted || sound.unavailable ? (
          <VolumeX aria-hidden="true" />
        ) : (
          <Volume2 aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        className={styles.iconButton}
        aria-label="Close Getting Started"
        disabled={locked}
        data-onboarding-silent
        onClick={() => finish()}
      >
        <X aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <Dialog.Root open>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.modalOverlay} />
        <Dialog.Content
          className={styles.modal}
          onEscapeKeyDown={(event) => {
            event.preventDefault();
            finish();
          }}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            const active = document.activeElement;
            opener.current = active instanceof HTMLElement ? active : null;
            title.current?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (
              opener.current?.isConnected &&
              opener.current !== document.body
            ) {
              opener.current.focus({ preventScroll: true });
            } else {
              const heading = document.querySelector<HTMLElement>("main h1");
              if (heading && !heading.hasAttribute("tabindex")) {
                heading.tabIndex = -1;
                heading.addEventListener(
                  "blur",
                  () => heading.removeAttribute("tabindex"),
                  { once: true },
                );
              }
              heading?.focus({ preventScroll: true });
            }
          }}
          onKeyDown={onKeyDown}
          onTouchStart={(event) => {
            const touch = event.touches.length === 1 ? event.touches[0] : null;
            swipe.current = touch
              ? { x: touch.clientX, y: touch.clientY }
              : null;
          }}
          onTouchCancel={() => {
            swipe.current = null;
          }}
          onTouchEnd={onTouchEnd}
        >
          <Dialog.Title ref={title} tabIndex={-1} className="sr-only">
            Getting Started with TasMade
          </Dialog.Title>
          <Dialog.Description className="sr-only">
            A short guide to shopping at TasMade. Use the Back and Next buttons
            or the arrow keys to navigate.
          </Dialog.Description>
          <AnimatePresence
            onExitComplete={() => {
              if (!exit) return;
              onClosed(exit.result);
              if (exit.destination) router.replace(exit.destination);
            }}
          >
            {!exit && (
              <motion.div
                className={phase === "tour" ? styles.tour : styles.stage}
                data-phase={phase}
                initial={reduced ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.28 }}
                onPointerMove={(event) => {
                  if (
                    phase !== "welcome" ||
                    reduced ||
                    event.pointerType !== "mouse"
                  )
                    return;
                  const element = event.currentTarget;
                  element.style.setProperty(
                    "--glow-x",
                    `${(event.clientX / window.innerWidth - 0.5) * 28}px`,
                  );
                  element.style.setProperty(
                    "--glow-y",
                    `${(event.clientY / window.innerHeight - 0.5) * 22}px`,
                  );
                }}
                onPointerLeave={(event) => {
                  event.currentTarget.style.removeProperty("--glow-x");
                  event.currentTarget.style.removeProperty("--glow-y");
                }}
              >
                {phase === "tour" ? (
                  <OnboardingTour
                    key={index}
                    step={tourSteps[index]}
                    index={index}
                    total={tourSteps.length}
                    reduced={reduced}
                  >
                    {iconControls}
                    <div className={styles.tourNav}>
                      <button
                        type="button"
                        className={styles.secondary}
                        disabled={index === 0 || locked}
                        onClick={() => move(-1)}
                      >
                        <ArrowLeft aria-hidden="true" /> Back
                      </button>
                      <button
                        type="button"
                        className={styles.primary}
                        disabled={locked}
                        onClick={() =>
                          onLastTour
                            ? finish("completed", "/products")
                            : move(1)
                        }
                      >
                        {onLastTour ? "Explore TasMade" : "Next"}{" "}
                        <ArrowRight aria-hidden="true" />
                      </button>
                    </div>
                  </OnboardingTour>
                ) : (
                  <>
                    <div className={styles.glow} aria-hidden="true" />
                    <div className={styles.stageTools}>{iconControls}</div>
                    <div className={styles.book}>
                      <div className={styles.progressArea}>
                        {phase === "guide" && (
                          <>
                            <p className={styles.stepCount} role="status">
                              Step {index + 1} of {guideSteps.length}
                            </p>
                            <div
                              className={styles.progress}
                              role="progressbar"
                              aria-label="Guide progress"
                              aria-valuemin={0}
                              aria-valuenow={index + 1}
                              aria-valuemax={guideSteps.length}
                            >
                              {guideSteps.map((step, position) => (
                                <span key={step.art}>
                                  <motion.span
                                    initial={false}
                                    animate={{
                                      scaleX: position <= index ? 1 : 0,
                                    }}
                                    transition={{
                                      duration: reduced ? 0 : 0.28,
                                    }}
                                  />
                                </span>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                      <AnimatePresence mode="wait">
                        <OnboardingSlide
                          key={phase === "welcome" ? "welcome" : index}
                          index={phase === "welcome" ? null : index}
                          reduced={reduced}
                        />
                      </AnimatePresence>
                      <motion.div
                        className={styles.actions}
                        initial={reduced ? false : { opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{
                          duration: reduced ? 0 : 0.42,
                          delay: reduced ? 0 : 0.78,
                        }}
                      >
                        <div className={styles.guideNav}>
                          {phase === "guide" && index > 0 && (
                            <button
                              type="button"
                              className={styles.secondary}
                              disabled={locked}
                              onClick={() => move(-1)}
                            >
                              <ArrowLeft aria-hidden="true" /> Back
                            </button>
                          )}
                          <motion.button
                            type="button"
                            className={styles.primary}
                            disabled={locked}
                            whileHover={reduced ? undefined : { y: -2 }}
                            whileTap={reduced ? undefined : { scale: 0.97 }}
                            transition={buttonSpring}
                            onClick={() =>
                              phase === "guide" && onLastGuide
                                ? finish("completed", "/custom-order")
                                : move(1)
                            }
                          >
                            {phase === "welcome"
                              ? "Let's Get Started"
                              : onLastGuide
                                ? "Create your custom order"
                                : "Next"}
                            <ArrowRight aria-hidden="true" />
                          </motion.button>
                        </div>
                        {phase === "guide" && onLastGuide && (
                          <SparkleButton
                            className={styles.secondary}
                            disabled={locked}
                            onClick={startTour}
                          >
                            Take the website tour
                          </SparkleButton>
                        )}
                        <button
                          type="button"
                          className={styles.textButton}
                          disabled={locked}
                          data-onboarding-silent
                          onClick={() => finish()}
                        >
                          {phase === "welcome" ? "Maybe Later" : "Skip guide"}
                        </button>
                      </motion.div>
                    </div>
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
