"use server";

import {
  findLegacyAsset,
  findTaggedAsset,
  type AssetRef,
} from "@/lib/assets/asset-detail";
import { getAssetListItem, type AssetListItem } from "@/lib/assets/queries";
import { getCurrentUser } from "@/lib/current-user";
import { parseScannedLabel } from "@/lib/labels/scan";
import { scannedTextSchema } from "@/lib/schemas/asset";

type Failure = { error: string };

// The asset a scanned label belongs to, or why there is none.
async function findLabeledAsset(text: unknown): Promise<AssetRef | Failure> {
  const parsed = scannedTextSchema.safeParse(text);
  const label = parsed.success ? parseScannedLabel(parsed.data) : null;
  if (!label) return { error: "This is not an asset label." };

  if (label.kind === "tag") {
    return (
      (await findTaggedAsset(label.assetTag)) ?? {
        error: `No asset has the tag ${label.assetTag}.`,
      }
    );
  }
  return (
    (await findLegacyAsset(label.snipeId)) ?? {
      error: `No asset came from Snipe-IT asset ${label.snipeId}.`,
    }
  );
}

// Open mode: the asset to show. Anyone signed in may look an asset up.
export async function findScannedAsset(
  text: unknown,
): Promise<{ assetId: number } | Failure> {
  await getCurrentUser();
  const asset = await findLabeledAsset(text);
  return "error" in asset ? asset : { assetId: asset.id };
}

// Batch mode: the asset as a list row, to add to the scanned list.
export async function findScannedListItem(
  text: unknown,
): Promise<{ asset: AssetListItem } | Failure> {
  await getCurrentUser();
  const found = await findLabeledAsset(text);
  if ("error" in found) return found;
  const asset = await getAssetListItem(found.id);
  return asset ? { asset } : { error: "This asset no longer exists." };
}
