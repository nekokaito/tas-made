export type CropPosition = { x: number; y: number };
export function encodeProductCrop(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob || !blob.size)
        reject(new Error("The crop couldn't be created. Please try again."));
      else resolve(blob);
    }, "image/png");
  });
}
const clamp = (value: number) => Math.max(0, Math.min(1, value));

export function squareCrop(
  width: number,
  height: number,
  zoom: number,
  position: CropPosition,
) {
  if (
    ![width, height, zoom, position.x, position.y].every(Number.isFinite) ||
    width <= 0 ||
    height <= 0 ||
    zoom < 1
  )
    throw new RangeError("Invalid image crop dimensions or position.");
  const size = Math.min(width, height) / zoom;
  return {
    x: clamp(position.x) * (width - size),
    y: clamp(position.y) * (height - size),
    size,
  };
}

export function panCrop(
  width: number,
  height: number,
  zoom: number,
  position: CropPosition,
  dx: number,
  dy: number,
  viewport: number,
): CropPosition {
  if (![dx, dy, viewport].every(Number.isFinite) || viewport <= 0)
    throw new RangeError("Invalid crop movement.");
  const crop = squareCrop(width, height, zoom, position);
  return {
    x:
      width === crop.size
        ? 0.5
        : clamp((crop.x - (dx * crop.size) / viewport) / (width - crop.size)),
    y:
      height === crop.size
        ? 0.5
        : clamp((crop.y - (dy * crop.size) / viewport) / (height - crop.size)),
  };
}

export function drawSquareCrop(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  zoom: number,
  position: CropPosition,
): boolean {
  const context = canvas.getContext("2d");
  if (!context) return false;
  const crop = squareCrop(
    image.naturalWidth,
    image.naturalHeight,
    zoom,
    position,
  );
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(
    image,
    crop.x,
    crop.y,
    crop.size,
    crop.size,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  return true;
}
