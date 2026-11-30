"use client";

import Image from "next/image";
import { useState } from "react";
import { Download, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ReferenceImageViewer({ requestId }: { requestId: string }) {
  const [zoom, setZoom] = useState(1);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const source = `/api/cms/reference/${encodeURIComponent(requestId)}`;
  const ready = state === "ready";

  return (
    <section
      aria-label="Customer reference image viewer"
      className="space-y-3 rounded-lg border p-3"
    >
      <h3 className="font-semibold">Customer reference</h3>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Zoom out"
          disabled={!ready || zoom <= 1}
          onClick={() => setZoom((value) => Math.max(1, value - 0.5))}
        >
          <ZoomOut aria-hidden="true" />
        </Button>
        <span
          className="min-w-12 text-center text-xs tabular-nums"
          aria-live="polite"
        >
          {Math.round(zoom * 100)}%
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Zoom in"
          disabled={!ready || zoom >= 4}
          onClick={() => setZoom((value) => Math.min(4, value + 0.5))}
        >
          <ZoomIn aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={!ready || zoom === 1}
          onClick={() => setZoom(1)}
        >
          <RotateCcw aria-hidden="true" /> Fit
        </Button>
        <Button asChild variant="outline">
          <a href={`${source}?download=1`} download>
            <Download aria-hidden="true" /> Download original
          </a>
        </Button>
      </div>
      {state === "loading" && (
        <p role="status" className="text-sm text-muted-foreground">
          Loading original image…
        </p>
      )}
      {state === "error" && (
        <div role="alert" className="space-y-2 text-sm">
          <p>Could not load the original image.</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setState("loading");
              setAttempt((value) => value + 1);
            }}
          >
            Try again
          </Button>
        </div>
      )}
      <div
        tabIndex={0}
        role="region"
        aria-label="Original reference image; scroll to explore when zoomed"
        className="max-h-[60dvh] overflow-auto rounded-lg bg-muted focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <Image
          key={attempt}
          src={`${source}?size=original`}
          alt="Customer reference"
          width={1600}
          height={1200}
          unoptimized
          loading="eager"
          onLoad={() => setState("ready")}
          onError={() => setState("error")}
          className={state === "error" ? "hidden" : "block max-w-none"}
          style={{ width: `${zoom * 100}%`, height: "auto" }}
        />
      </div>
      {ready && (
        <p className="text-xs text-muted-foreground">
          Original quality. Scroll to explore when zoomed.
        </p>
      )}
    </section>
  );
}
