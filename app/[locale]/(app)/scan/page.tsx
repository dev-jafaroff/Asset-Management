import { ListChecks, ScanLine, type LucideIcon } from "lucide-react";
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

type ScanPageProps = PageProps<"/[locale]/scan">;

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

const modeIcons: Record<ScanMode, LucideIcon> = {
  open: ScanLine,
  batch: ListChecks,
};

// Which mode is on, with what a scan does in it. Switching replaces the
// page entry, so Back leaves the scan page.
function ScanModeSwitch({ active }: { active: ScanMode }) {
  const activeMode = scanModes.find((mode) => mode.slug === active);
  return (
    <div className="flex w-full max-w-md flex-col gap-2">
      <nav aria-label="Scan mode" className="grid grid-cols-2 gap-2">
        {scanModes.map((mode) => {
          const Icon = modeIcons[mode.slug];
          const isActive = mode.slug === active;
          return (
            <Link
              key={mode.slug}
              href={getScanModePath(mode.slug)}
              replace
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon aria-hidden className="size-4" />
              {mode.label}
            </Link>
          );
        })}
      </nav>
      <p className="text-sm text-muted-foreground">{activeMode?.hint}</p>
    </div>
  );
}
