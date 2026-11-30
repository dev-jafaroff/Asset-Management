import { create } from "qrcode";
import { requireEnv } from "@/lib/env";

// New QR labels open <LABEL_BASE_URL>/a/<asset tag>, e.g.
// https://inventory.myit.az/a/PC-00123: the tag printed next to the code is
// the whole link, so a label never depends on an id of this database.

// The route that opens a labeled asset (app/a/[assetTag]/route.ts).
export function getAssetTagPath(assetTag: string): string {
  return `/a/${encodeURIComponent(assetTag)}`;
}

// What the QR code on the asset's label holds.
export function getLabelUrl(assetTag: string): string {
  return new URL(getAssetTagPath(assetTag), requireEnv("LABEL_BASE_URL")).href;
}

// A QR code as one SVG path of its dark modules, in a size × size grid
// (one unit per module, no quiet zone).
export type QrCode = { size: number; path: string };

// Medium error correction (15% of the code may be lost) keeps the code small
// enough for 24 mm tape and still reads with a scratched label.
export function createQrCode(text: string): QrCode {
  const { modules } = create(text, { errorCorrectionLevel: "M" });
  const commands: string[] = [];
  for (let row = 0; row < modules.size; row++) {
    for (let column = 0; column < modules.size; column++) {
      if (modules.get(row, column)) commands.push(`M${column} ${row}h1v1h-1z`);
    }
  }
  return { size: modules.size, path: commands.join("") };
}
