import { test } from "node:test";
import assert from "node:assert/strict";
import {
  drawSquareCrop,
  encodeProductCrop,
  panCrop,
  squareCrop,
} from "../lib/cms/image-crop";

test("square crops respect user positioning for landscape, portrait and zoomed photos", () => {
  assert.deepEqual(squareCrop(1600, 1000, 1, { x: 0.5, y: 0.5 }), {
    x: 300,
    y: 0,
    size: 1000,
  });
  assert.deepEqual(squareCrop(1000, 1600, 1, { x: 0.5, y: 1 }), {
    x: 0,
    y: 600,
    size: 1000,
  });
  assert.deepEqual(squareCrop(1000, 1000, 2, { x: 1, y: 0 }), {
    x: 500,
    y: 0,
    size: 500,
  });
  assert.deepEqual(squareCrop(1600, 1000, 1, { x: -5, y: 5 }), {
    x: 0,
    y: 0,
    size: 1000,
  });
});

test("cropped uploads preserve pixels with lossless PNG encoding", async () => {
  const blob = new Blob(["png"], { type: "image/png" });
  const canvas = {
    toBlob: (callback: BlobCallback, type: string, quality?: number) => {
      assert.equal(type, "image/png");
      assert.equal(quality, undefined);
      callback(blob);
    },
  } as unknown as HTMLCanvasElement;
  assert.equal(await encodeProductCrop(canvas), blob);
  await assert.rejects(
    encodeProductCrop({
      toBlob: (callback: BlobCallback) => callback(null),
    } as unknown as HTMLCanvasElement),
    /couldn't be created/,
  );
});

test("the exported canvas uses the chosen source rectangle at 1000 square pixels", () => {
  let drawn: unknown[] = [];
  const context = {
    clearRect: () => {},
    imageSmoothingQuality: "low",
    drawImage: (...args: unknown[]) => {
      drawn = args;
    },
  };
  const canvas = {
    width: 1000,
    height: 1000,
    getContext: () => context,
  } as unknown as HTMLCanvasElement;
  const image = { naturalWidth: 1600, naturalHeight: 1000 } as HTMLImageElement;
  assert.equal(drawSquareCrop(canvas, image, 1, { x: 1, y: 0.5 }), true);
  assert.deepEqual(drawn, [image, 600, 0, 1000, 1000, 0, 0, 1000, 1000]);
  assert.equal(context.imageSmoothingQuality, "high");
  assert.equal(
    drawSquareCrop(
      { getContext: () => null } as unknown as HTMLCanvasElement,
      image,
      1,
      { x: 0.5, y: 0.5 },
    ),
    false,
  );
});

test("dragging pans the photo and cannot expose space outside the image", () => {
  assert.deepEqual(panCrop(1600, 1000, 1, { x: 0.5, y: 0.5 }, 30, 0, 300), {
    x: 1 / 3,
    y: 0.5,
  });
  assert.deepEqual(
    panCrop(1600, 1000, 1, { x: 0.5, y: 0.5 }, 10000, -10000, 300),
    { x: 0, y: 0.5 },
  );
  assert.deepEqual(panCrop(1000, 1000, 1, { x: 0.5, y: 0.5 }, 10, 10, 300), {
    x: 0.5,
    y: 0.5,
  });
  assert.throws(() => squareCrop(0, 1000, 1, { x: 0, y: 0 }), RangeError);
  assert.throws(() => squareCrop(1000, 1000, 0, { x: 0, y: 0 }), RangeError);
  assert.throws(
    () => panCrop(1000, 1000, 1, { x: 0, y: 0 }, 0, 0, 0),
    RangeError,
  );
});
