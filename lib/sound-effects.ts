const sounds = {
  paper: { file: "paper.2720ad9a7f2d.mp3", volume: 0.85 },
  tap: { file: "tap.fb77c3c92aca.mp3", volume: 0.24 },
  select: { file: "select.e8973b142733.mp3", volume: 0.26 },
  press: { file: "press.8134a3b9dd6c.mp3", volume: 0.22 },
  notification: { file: "notification.702b60fd411a.mp3", volume: 0.55 },
  clear: { file: "clear.7db450a244d0.mp3", volume: 0.55 },
} as const;

export type SoundEffect = keyof typeof sounds;

const effects = Object.keys(sounds) as SoundEffect[];
const files = new Map<SoundEffect, Promise<ArrayBuffer>>();
const buffers = new Map<SoundEffect, Promise<AudioBuffer>>();
let context: AudioContext | undefined;
let resuming: Promise<void> | undefined;

function fetchSound(effect: SoundEffect) {
  const cached = files.get(effect);
  if (cached) return cached;

  const pending = fetch(`/sounds/${sounds[effect].file}`)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Sound request failed with ${response.status}`);
      }
      return response.arrayBuffer();
    })
    .catch((error: unknown) => {
      files.delete(effect);
      throw error;
    });
  files.set(effect, pending);
  return pending;
}

export function preloadSoundEffects(
  selected: readonly SoundEffect[] = effects,
) {
  for (const effect of selected) {
    if (!buffers.has(effect)) {
      void fetchSound(effect).catch((error: unknown) =>
        console.warn(`Unable to preload the ${effect} sound`, error),
      );
    }
  }
}

function decodeSound(engine: AudioContext, effect: SoundEffect) {
  const cached = buffers.get(effect);
  if (cached) return cached;

  const pending = fetchSound(effect)
    .then((data) => engine.decodeAudioData(data))
    .catch((error: unknown) => {
      buffers.delete(effect);
      throw error;
    })
    .finally(() => files.delete(effect));
  buffers.set(effect, pending);
  return pending;
}

export function unlockSoundEffects() {
  if (
    typeof AudioContext === "undefined" ||
    navigator.userActivation?.isActive === false
  ) return;
  context ??= new AudioContext();
  if (context.state === "running" || resuming) return;

  resuming = context
    .resume()
    .catch((error: unknown) => console.warn("Unable to start sound effects", error))
    .finally(() => {
      resuming = undefined;
    });
}

export async function playSoundEffect(effect: SoundEffect) {
  const engine = context;
  if (!engine || (engine.state !== "running" && !resuming)) return;

  const requestedAt = performance.now();
  try {
    const [buffer] = await Promise.all([decodeSound(engine, effect), resuming]);
    // A slow first download should not play after the interaction has passed.
    if (engine.state !== "running" || performance.now() - requestedAt > 500) {
      return;
    }

    const source = engine.createBufferSource();
    const volume = engine.createGain();
    source.buffer = buffer;
    volume.gain.value = sounds[effect].volume;
    source.connect(volume).connect(engine.destination);
    source.onended = () => {
      source.disconnect();
      volume.disconnect();
    };
    source.start();
  } catch (error) {
    console.warn(`Unable to play the ${effect} sound`, error);
  }
}
