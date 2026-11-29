"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  drawSquareCrop,
  encodeProductCrop,
  panCrop,
  type CropPosition,
} from "@/lib/cms/image-crop";

export function ProductImageCrop({
  file,
  onConfirm,
  onCancel,
}: {
  file: File;
  onConfirm: (file: File) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{
    pointerId: number;
    x: number;
    y: number;
    position: CropPosition;
  } | null>(null);
  const alive = useRef(false);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState<CropPosition>({ x: 0.5, y: 0.5 });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    alive.current = true;
    const source = new Image();
    const url = URL.createObjectURL(file);
    source.onload = () => {
      if (!alive.current) return;
      if (!canvas.current?.getContext("2d")) {
        setError("Image cropping is unavailable in this browser.");
        return;
      }
      setImage(source);
    };
    source.onerror = () => {
      if (alive.current)
        setError("This image couldn't be opened. Choose another photo.");
    };
    source.src = url;
    return () => {
      alive.current = false;
      source.onload = null;
      source.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    if (!image || !canvas.current) return;
    drawSquareCrop(canvas.current, image, zoom, position);
  }, [image, zoom, position]);

  const confirm = async () => {
    if (!canvas.current || !image || saving) return;
    if (!drawSquareCrop(canvas.current, image, zoom, position)) {
      setError("Image cropping is unavailable in this browser.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const blob = await encodeProductCrop(canvas.current);
      if (!alive.current) return;
      if (blob.size > 4 * 1024 * 1024) {
        setError("This crop exceeds 4 MiB. Choose another image.");
        return;
      }
      onConfirm(
        new File([blob], `${file.name.replace(/\.[^.]+$/, "")}-cropped.png`, {
          type: blob.type,
        }),
      );
    } catch (error) {
      if (alive.current)
        setError(
          error instanceof Error
            ? error.message
            : "The crop couldn't be created. Please try again.",
        );
    } finally {
      if (alive.current) setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onCancel();
      }}
    >
      <DialogContent
        className="max-w-lg"
        onEscapeKeyDown={(event) => {
          if (saving) event.preventDefault();
        }}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogTitle className="text-xl font-semibold">
          Crop product photo
        </DialogTitle>
        <DialogDescription className="mt-2 text-sm text-muted-foreground">
          Drag to position your photo and zoom to frame it. Your crop will be
          saved at 1000 × 1000 pixels.
        </DialogDescription>
        <div className="relative mt-5 overflow-hidden rounded-xl border bg-[#eee8f3]">
          <canvas
            ref={canvas}
            width={1000}
            height={1000}
            data-cursor="drag"
            tabIndex={image && !saving ? 0 : -1}
            aria-label="Photo crop preview. Drag or use arrow keys to move the photo."
            className="mx-auto block aspect-square h-auto w-full max-w-[min(100%,45dvh)] touch-none cursor-grab bg-white outline-offset-[-3px] focus-visible:outline-2 focus-visible:outline-[#9575ad] active:cursor-grabbing"
            onPointerDown={(event) => {
              if (!image || saving || event.button !== 0) return;
              event.preventDefault();
              event.currentTarget.focus();
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = {
                pointerId: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                position,
              };
            }}
            onPointerMove={(event) => {
              const start = drag.current;
              if (
                !start ||
                start.pointerId !== event.pointerId ||
                !image ||
                saving
              )
                return;
              setPosition(
                panCrop(
                  image.naturalWidth,
                  image.naturalHeight,
                  zoom,
                  start.position,
                  event.clientX - start.x,
                  event.clientY - start.y,
                  event.currentTarget.getBoundingClientRect().width,
                ),
              );
            }}
            onPointerUp={(event) => {
              if (drag.current?.pointerId === event.pointerId) {
                drag.current = null;
                event.currentTarget.releasePointerCapture(event.pointerId);
              }
            }}
            onPointerCancel={() => {
              drag.current = null;
            }}
            onLostPointerCapture={() => {
              drag.current = null;
            }}
            onKeyDown={(event) => {
              if (
                !image ||
                saving ||
                !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(
                  event.key,
                )
              )
                return;
              event.preventDefault();
              const step = event.shiftKey ? 20 : 5;
              setPosition(
                panCrop(
                  image.naturalWidth,
                  image.naturalHeight,
                  zoom,
                  position,
                  event.key === "ArrowLeft"
                    ? -step
                    : event.key === "ArrowRight"
                      ? step
                      : 0,
                  event.key === "ArrowUp"
                    ? -step
                    : event.key === "ArrowDown"
                      ? step
                      : 0,
                  event.currentTarget.getBoundingClientRect().width,
                ),
              );
            }}
          />
          {!image && (
            <p
              role="status"
              className="absolute inset-0 flex items-center justify-center text-sm"
            >
              {error ? "Image unavailable" : "Loading photo…"}
            </p>
          )}
        </div>
        <label htmlFor={id} className="mt-4 block text-sm font-medium">
          Zoom
        </label>
        <div className="mt-2 flex items-center gap-3">
          <ZoomOut size={18} aria-hidden="true" />
          <input
            id={id}
            type="range"
            min={1}
            max={4}
            step={0.01}
            value={zoom}
            disabled={!image || saving}
            onChange={(event) => setZoom(Number(event.target.value))}
            className="min-h-10 w-full accent-[#88709d]"
          />
          <ZoomIn size={18} aria-hidden="true" />
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2 border-t pt-4">
          <Button
            type="button"
            variant="ghost"
            disabled={!image || saving}
            onClick={() => {
              setZoom(1);
              setPosition({ x: 0.5, y: 0.5 });
            }}
          >
            Reset
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={onCancel}
          >
            Cancel crop
          </Button>
          <Button type="button" disabled={!image || saving} onClick={confirm}>
            {saving ? "Preparing…" : "Use crop"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
