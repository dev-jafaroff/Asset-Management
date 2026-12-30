"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { findScannedListItem } from "@/app/[locale]/(app)/scan/actions";
import { AssetTypeIcon } from "@/components/assets/asset-icons";
import { BulkActionBar } from "@/components/assets/bulk-action-bar";
import { StatusBadge } from "@/components/assets/status-badge";
import { QrScanner, ScanStatus } from "@/components/scan/qr-scanner";
import { ScanInput } from "@/components/scan/scan-input";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { BulkActionOptions } from "@/lib/assets/asset-form-options";
import { getAssetPath } from "@/lib/assets/asset-types";
import {
  getAssetDisplayName,
  getAssetDisplayStatus,
  getAssetHolder,
  getAssetSubtitle,
} from "@/lib/assets/format";
import type { AssetListItem } from "@/lib/assets/queries";

type ScanMessage = { text: string; error: boolean };

type ScanBatchProps = {
  // The bulk action lists; undefined for roles that may not change assets,
  // who can still collect and look.
  options?: BulkActionOptions;
};

// Scan labels one after another into a list, then check them out, check
// them in, change their status or print their labels at once, with the same
// actions as a selection in an asset list. The list lives on this page
// only: leaving or reloading it starts a new one.
export function ScanBatch({ options }: ScanBatchProps) {
  // Newest first, so the last scan is on top.
  const [assets, setAssets] = useState<AssetListItem[]>([]);
  const [message, setMessage] = useState<ScanMessage | null>(null);
  const [adding, startAdding] = useTransition();

  function add(text: string) {
    startAdding(async () => {
      const result = await findScannedListItem(text);
      if ("error" in result) {
        setMessage({ text: result.error, error: true });
        return;
      }
      const { asset } = result;
      const name = getAssetDisplayName(asset);
      const isListed = assets.some((listed) => listed.id === asset.id);
      setMessage({
        text: isListed ? `${name} is already on the list.` : `Added ${name}.`,
        error: false,
      });
      // A USB scanner can send the next label before this one is back, so
      // the list is checked again as it is updated.
      if (!isListed) {
        setAssets((current) =>
          current.some((listed) => listed.id === asset.id)
            ? current
            : [asset, ...current],
        );
      }
    });
  }

  function remove(assetId: number) {
    setAssets((current) => current.filter((asset) => asset.id !== assetId));
  }

  function clear() {
    setAssets([]);
    setMessage(null);
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
      <div className="flex flex-col gap-3">
        <QrScanner onScan={add} paused={adding} />
        <ScanInput onScan={add} />
        <ScanStatus error={!adding && message?.error === true}>
          {adding
            ? "Adding…"
            : (message?.text ?? "Scan each asset's QR label to list it.")}
        </ScanStatus>
      </div>

      <div className="flex flex-col gap-3">
        {options && (
          <BulkActionBar selected={assets} options={options} onClear={clear} />
        )}
        <Card>
          <CardHeader>
            <CardTitle>Scanned ({assets.length})</CardTitle>
            {/* Editors clear the list from the action bar above. */}
            {!options && assets.length > 0 && (
              <CardAction>
                <Button variant="ghost" size="sm" onClick={clear}>
                  <X aria-hidden />
                  Clear
                </Button>
              </CardAction>
            )}
          </CardHeader>
          <CardContent>
            {assets.length === 0 ? (
              <p className="text-muted-foreground">
                Scanned assets show up here.
              </p>
            ) : (
              <ul className="divide-y">
                {assets.map((asset) => (
                  <ScannedRow
                    key={asset.id}
                    asset={asset}
                    onRemove={() => remove(asset.id)}
                  />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// One scanned asset. Its page opens in a new tab, so the list here stays.
function ScannedRow({
  asset,
  onRemove,
}: {
  asset: AssetListItem;
  onRemove: () => void;
}) {
  const name = getAssetDisplayName(asset);
  const details = [getAssetSubtitle(asset), getAssetHolder(asset)]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
      <AssetTypeIcon type={asset.type} />
      <div className="min-w-0 flex-1">
        <Link
          href={getAssetPath(asset.type, asset.id)}
          target="_blank"
          rel="noopener"
          className="font-medium hover:text-primary hover:underline"
        >
          {name}
        </Link>
        {details && (
          <p className="truncate text-xs text-muted-foreground">{details}</p>
        )}
      </div>
      <StatusBadge status={getAssetDisplayStatus(asset)} />
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Remove ${name} from the list`}
        onClick={onRemove}
      >
        <X aria-hidden />
      </Button>
    </li>
  );
}
