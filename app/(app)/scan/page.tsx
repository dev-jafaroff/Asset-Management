import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ScanBatch } from "@/components/scan/scan-batch";
import { ScanToOpen } from "@/components/scan/scan-to-open";
import { ScannedAssetCard } from "@/components/scan/scanned-asset-card";
import { Skeleton } from "@/components/ui/skeleton";
import { getPermittedBulkActionOptions } from "@/lib/assets/asset-form-options";
import { assignTargets } from "@/lib/assets/asset-types";
import {
  getScanMode,
  getScanModePath,
  SCAN_ASSET_PARAM,
  SCAN_MODE_PARAM,
  scanModes,
  type ScanMode,
} from "@/lib/labels/scan";
import { getParam, getPositiveIntParam } from "@/lib/search-params";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Scan" };

type ScanPageProps = PageProps<"/scan">;

export default function ScanPage({ searchParams }: ScanPageProps) {
  return (
    <div className="flex flex-col">
      <PageHeader
        title="Scan"
        description="Scan QR labels, new or from Snipe-IT: one by one to see each asset, or as a batch to check out, check in or print together."
      />
      <Suspense
        fallback={<Skeleton className="aspect-square w-full max-w-md" />}
      >
        <ScanContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

// The asset just scanned, or the chosen mode with its camera.
async function ScanContent({
  searchParams,
}: Pick<ScanPageProps, "searchParams">) {
  const params = await searchParams;
  const assetId = getPositiveIntParam(params, SCAN_ASSET_PARAM);
  if (assetId !== undefined) return <ScannedAssetCard assetId={assetId} />;

  const mode = getScanMode(getParam(params, SCAN_MODE_PARAM));
  return (
    <div className="flex flex-col gap-4">
      <ScanModeSwitch active={mode} />
      {mode === "batch" ? (
        // A batch can hold any type, so holders of every kind are offered.
        <ScanBatch
          options={await getPermittedBulkActionOptions(assignTargets)}
        />
      ) : (
        <ScanToOpen />
      )}
    </div>
  );
}

// Switching mode replaces the page entry, so Back leaves the scan page.
function ScanModeSwitch({ active }: { active: ScanMode }) {
  return (
    <nav
      aria-label="Scan mode"
      className="inline-flex w-fit gap-1 rounded-lg bg-muted p-1"
    >
      {scanModes.map((mode) => (
        <Link
          key={mode.slug}
          href={getScanModePath(mode.slug)}
          replace
          aria-current={mode.slug === active ? "page" : undefined}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground",
            mode.slug === active &&
              "bg-background font-medium text-foreground shadow-sm",
          )}
        >
          {mode.label}
        </Link>
      ))}
    </nav>
  );
}
