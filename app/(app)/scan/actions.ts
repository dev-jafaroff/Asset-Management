"use server";

import {
  getLegacyAssetPath,
  getTaggedAssetPath,
} from "@/lib/assets/asset-detail";
import { getCurrentUser } from "@/lib/current-user";
import { parseScannedLabel } from "@/lib/labels/scan";
import { scannedTextSchema } from "@/lib/schemas/asset";

export type ScanResult = { path: string } | { error: string };

// The page of the asset a scanned label belongs to, or why there is none.
// Anyone signed in may look an asset up.
export async function findScannedAsset(text: unknown): Promise<ScanResult> {
  await getCurrentUser();
  const parsed = scannedTextSchema.safeParse(text);
  const label = parsed.success ? parseScannedLabel(parsed.data) : null;
  if (!label) return { error: "This is not an asset label." };

  if (label.kind === "tag") {
    const path = await getTaggedAssetPath(label.assetTag);
    return path
      ? { path }
      : { error: `No asset has the tag ${label.assetTag}.` };
  }
  const path = await getLegacyAssetPath(label.snipeId);
  return path
    ? { path }
    : { error: `No asset came from Snipe-IT asset ${label.snipeId}.` };
}
