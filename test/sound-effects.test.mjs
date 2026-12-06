import { expect, mock, spyOn, test } from "bun:test";
import {
  playSoundEffect,
  preloadSoundEffects,
  unlockSoundEffects,
} from "@/lib/sound-effects";

test("short sounds preload once and reuse decoded audio across plays", async () => {
  const fetchFile = spyOn(globalThis, "fetch").mockImplementation(
    async () => new Response(new Uint8Array([1, 2, 3])),
  );
  const start = mock();
  const disconnect = mock();
  const volume = { gain: { value: 0 }, connect: mock(), disconnect };
  const decode = mock(async () => ({}));
  const originalAudioContext = Object.getOwnPropertyDescriptor(
    globalThis,
    "AudioContext",
  );
  Object.defineProperty(globalThis, "AudioContext", {
    configurable: true,
    value: class {
      state = "running";
      decodeAudioData = decode;
      createGain = () => volume;
      createBufferSource = () => ({
        buffer: null,
        onended: disconnect,
        start,
        connect: () => volume,
        disconnect,
      });
    },
  });

  try {
    preloadSoundEffects();
    preloadSoundEffects();
    await playSoundEffect("paper");
    expect(start).not.toHaveBeenCalled();

    unlockSoundEffects();
    await Promise.all([playSoundEffect("press"), playSoundEffect("press")]);
    preloadSoundEffects();
    await playSoundEffect("press");
    expect(start).toHaveBeenCalledTimes(3);
    expect(decode).toHaveBeenCalledTimes(1);
    await playSoundEffect("notification");
    await playSoundEffect("notification");
    expect(start).toHaveBeenCalledTimes(5);
    expect(decode).toHaveBeenCalledTimes(2);
    await playSoundEffect("clear");
    await playSoundEffect("clear");
    expect(start).toHaveBeenCalledTimes(7);
    expect(decode).toHaveBeenCalledTimes(3);
    expect(fetchFile).toHaveBeenCalledTimes(6);
    expect(fetchFile).toHaveBeenCalledWith(
      "/sounds/notification.702b60fd411a.mp3",
    );
    expect(fetchFile).toHaveBeenCalledWith("/sounds/clear.7db450a244d0.mp3");
  } finally {
    fetchFile.mockRestore();
    if (originalAudioContext) {
      Object.defineProperty(globalThis, "AudioContext", originalAudioContext);
    } else {
      Reflect.deleteProperty(globalThis, "AudioContext");
    }
  }
});
