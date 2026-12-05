"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApiError, cmsApi } from "@/lib/cms/client";
import { AuthRequestError, authRequest } from "@/lib/auth/client";
import {
  readOrderReceipt,
  receiptVerificationMessage,
} from "@/lib/cms/order-receipt";

interface DownloadReceiptButtonProps {
  orderId: string;
  scope: "customer" | "cms";
}

export default function DownloadReceiptButton({
  orderId,
  scope,
}: DownloadReceiptButtonProps) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");

  async function downloadReceipt() {
    setDownloading(true);
    setError("");
    try {
      const id = encodeURIComponent(orderId);
      const [detail, { renderOrderReceipt }] = await Promise.all([
        scope === "cms"
          ? cmsApi<unknown>(`orders/${id}/receipt`)
          : authRequest<unknown>(`orders/${id}/receipt`),
        import("@/lib/cms/render-order-receipt"),
      ]);
      const receipt = readOrderReceipt(detail);
      const pdf = await renderOrderReceipt(receipt);
      const url = URL.createObjectURL(pdf);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Tas-Made-${receipt.order.order_number.replace(/[^a-z0-9_-]/gi, "-")}-receipt.pdf`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch (error) {
      const status =
        error instanceof AuthRequestError || error instanceof ApiError
          ? error.status
          : null;
      setError(
        status === 409
          ? receiptVerificationMessage
          : status === 503
            ? "Receipt downloads are temporarily unavailable."
            : "The receipt could not be downloaded. Please try again.",
      );
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div
      className={scope === "cms" ? "w-full min-w-0 md:w-auto" : "max-w-full"}
    >
      <Button
        type="button"
        variant="outline"
        disabled={downloading}
        aria-label={
          scope === "cms"
            ? downloading
              ? "Creating receipt…"
              : "Download receipt"
            : undefined
        }
        onClick={() => void downloadReceipt()}
        className={
          scope === "cms"
            ? "min-h-11 w-full px-3 md:min-h-9"
            : "min-h-11 rounded-full px-3 text-[#783c5e]"
        }
      >
        <Download aria-hidden="true" />
        {scope === "customer" &&
          (downloading ? "Creating receipt…" : "Download receipt")}
      </Button>
      {error && (
        <p role="alert" className="mt-1 text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
