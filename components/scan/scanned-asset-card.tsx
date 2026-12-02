import { ExternalLink, ScanLine, SearchX } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import {
  AssetHistory,
  HistoryFallback,
} from "@/components/assets/asset-history";
import { AssetTypeIcon } from "@/components/assets/asset-icons";
import {
  AssignmentActions,
  AssignmentCard,
} from "@/components/assets/assignment-card";
import { StatusBadge } from "@/components/assets/status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getAssetDetail } from "@/lib/assets/asset-detail";
import { getAssetPath } from "@/lib/assets/asset-types";
import {
  getAssetDisplayName,
  getAssetDisplayStatus,
  getAssetSubtitle,
} from "@/lib/assets/format";
import { SCAN_PATH } from "@/lib/labels/scan";

// How much history the scan page shows; the asset's page has all of it.
const RECENT_EVENTS = 5;

// Back to the camera for the next label. Replaces this entry, so Back
// does not step through every asset scanned.
function ScanNextButton() {
  return (
    <Button
      variant="outline"
      size="sm"
      nativeButton={false}
      render={<Link href={SCAN_PATH} replace />}
    >
      <ScanLine aria-hidden />
      Scan next
    </Button>
  );
}

// The asset just scanned: what it is, who has it with check in / check out,
// and what happened to it lately. Checking in or out refreshes the card.
export async function ScannedAssetCard({ assetId }: { assetId: number }) {
  const asset = await getAssetDetail(assetId);
  if (!asset) {
    return (
      <Card className="w-full max-w-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SearchX aria-hidden className="size-4" />
            This asset no longer exists
          </CardTitle>
        </CardHeader>
        <CardFooter>
          <ScanNextButton />
        </CardFooter>
      </Card>
    );
  }

  const path = getAssetPath(asset.type, asset.id);
  const subtitle = getAssetSubtitle(asset);

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <Card>
        <CardHeader>
          <div className="flex min-w-0 items-center gap-3">
            <AssetTypeIcon type={asset.type} size="md" />
            <div className="min-w-0">
              <CardTitle className="text-base">
                {getAssetDisplayName(asset)}
              </CardTitle>
              {subtitle && (
                <p className="truncate text-sm text-muted-foreground">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <CardAction className="self-center">
            <StatusBadge status={getAssetDisplayStatus(asset)} />
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-wrap gap-2">
          {/* What a scan is mostly for, so first. */}
          <AssignmentActions asset={asset} />
          <ScanNextButton />
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href={path} />}
          >
            <ExternalLink aria-hidden />
            Open page
          </Button>
        </CardFooter>
      </Card>

      <AssignmentCard asset={asset} showActions={false} />

      <Suspense fallback={<HistoryFallback title="Recent history" />}>
        <AssetHistory
          assetId={asset.id}
          limit={RECENT_EVENTS}
          title="Recent history"
          action={
            <Link href={path} className="text-primary hover:underline">
              All history
            </Link>
          }
        />
      </Suspense>
    </div>
  );
}
