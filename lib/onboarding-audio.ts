export const onboardingSound = "/sounds/onboarding-welcome.mp3";

// Keep the browser interaction synchronous up to play() so it receives user activation.
export function createOnboardingAudio(
  audio: Pick<HTMLAudioElement, "play" | "pause" | "muted">,
  unavailable: () => void,
) {
  let played = false;
  let pending = false;
  let failed = false;
  let stopped = false;

  return {
    async play() {
      if (played || pending || failed || stopped || audio.muted) return;
      pending = true;
      try {
        await audio.play();
        if (stopped) audio.pause();
        else played = true;
      } catch (error) {
        if (
          !stopped &&
          (!(error instanceof Error) || error.name !== "NotAllowedError")
        ) {
          failed = true;
          unavailable();
        }
      } finally {
        pending = false;
      }
    },
    mute(muted: boolean) {
      audio.muted = muted;
    },
    stop() {
      stopped = true;
      audio.pause();
    },
  };
}
