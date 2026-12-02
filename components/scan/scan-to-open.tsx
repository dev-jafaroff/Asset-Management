"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { findScannedAsset } from "@/app/(app)/scan/actions";
import { QrScanner } from "@/components/scan/qr-scanner";
import { getScannedAssetPath } from "@/lib/labels/scan";

// Scan a label, new or from Snipe-IT, and its asset opens on the scan page
// (ScannedAssetCard). A label of no asset says so and scanning goes on.
export function ScanToOpen() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [opening, startOpening] = useTransition();

  function open(text: string) {
    startOpening(async () => {
      const result = await findScannedAsset(text);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setError(null);
      router.push(getScannedAssetPath(result.assetId));
    });
  }

  return (
    <div className="flex w-full max-w-md flex-col gap-3">
      <QrScanner onScan={open} paused={opening} />
      <p
        role="status"
        className={
          error ? "text-sm text-destructive" : "text-sm text-muted-foreground"
        }
      >
        {opening
          ? "Opening…"
          : (error ?? "Hold an asset's QR label inside the frame.")}
      </p>
    </div>
  );
}
