import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ScanToOpen } from "@/components/scan/scan-to-open";
import { ScannedAssetCard } from "@/components/scan/scanned-asset-card";
import { Skeleton } from "@/components/ui/skeleton";
import { SCAN_ASSET_PARAM } from "@/lib/labels/scan";
import { getPositiveIntParam } from "@/lib/search-params";

export const metadata: Metadata = { title: "Scan" };

type ScanPageProps = PageProps<"/scan">;

export default function ScanPage({ searchParams }: ScanPageProps) {
  return (
    <div className="flex flex-col">
      <PageHeader
        title="Scan"
        description="Scan an asset's QR label, new or from Snipe-IT, to check it in or out."
      />
      <Suspense
        fallback={<Skeleton className="aspect-square w-full max-w-md" />}
      >
        <ScanContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

// The asset just scanned, or the camera when there is none.
async function ScanContent({
  searchParams,
}: Pick<ScanPageProps, "searchParams">) {
  const assetId = getPositiveIntParam(await searchParams, SCAN_ASSET_PARAM);
  return assetId === undefined ? (
    <ScanToOpen />
  ) : (
    <ScannedAssetCard assetId={assetId} />
  );
}
