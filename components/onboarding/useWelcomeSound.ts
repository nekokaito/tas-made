"use client";

import { useEffect, useRef, useState } from "react";
import { createOnboardingAudio, onboardingSound } from "@/lib/onboarding-audio";

export function useWelcomeSound() {
  const player = useRef<ReturnType<typeof createOnboardingAudio> | null>(null);
  const [muted, setMuted] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const audio = new Audio(onboardingSound);
    audio.volume = 0.55;
    const session = createOnboardingAudio(audio, () => setUnavailable(true));
    player.current = session;

    function resume(event: Event) {
      if (
        event.isTrusted &&
        !(event instanceof KeyboardEvent && event.key === "Escape") &&
        !(
          event.target instanceof Element &&
          event.target.closest("[data-onboarding-silent]")
        )
      ) {
        void session.play();
      }
    }
    document.addEventListener("click", resume, true);
    document.addEventListener("keydown", resume, true);
    document.addEventListener("touchend", resume, {
      capture: true,
      passive: true,
    });
    void session.play();

    return () => {
      document.removeEventListener("click", resume, true);
      document.removeEventListener("keydown", resume, true);
      document.removeEventListener("touchend", resume, true);
      session.stop();
      audio.removeAttribute("src");
      audio.load();
      player.current = null;
    };
  }, []);

  return {
    muted,
    unavailable,
    stop: () => player.current?.stop(),
    toggle() {
      const next = !muted;
      player.current?.mute(next);
      setMuted(next);
      if (!next) void player.current?.play();
    },
  };
}
