"use server";

import { findLegacyAsset, findTaggedAsset } from "@/lib/assets/asset-detail";
import { getCurrentUser } from "@/lib/current-user";
import { parseScannedLabel } from "@/lib/labels/scan";
import { scannedTextSchema } from "@/lib/schemas/asset";

export type ScanResult = { assetId: number } | { error: string };

// The asset a scanned label belongs to, or why there is none.
// Anyone signed in may look an asset up.
export async function findScannedAsset(text: unknown): Promise<ScanResult> {
  await getCurrentUser();
  const parsed = scannedTextSchema.safeParse(text);
  const label = parsed.success ? parseScannedLabel(parsed.data) : null;
  if (!label) return { error: "This is not an asset label." };

  if (label.kind === "tag") {
    const asset = await findTaggedAsset(label.assetTag);
    return asset
      ? { assetId: asset.id }
      : { error: `No asset has the tag ${label.assetTag}.` };
  }
  const asset = await findLegacyAsset(label.snipeId);
  return asset
    ? { assetId: asset.id }
    : { error: `No asset came from Snipe-IT asset ${label.snipeId}.` };
}
