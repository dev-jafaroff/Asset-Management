// What a scanned label points at. New labels hold <base>/a/<asset tag>
// (lib/labels/qr.ts), old Snipe-IT labels <base>/hardware/<Snipe-IT id>
// (app/hardware/[id]); only the path counts, so a label works whatever the
// domain. A bare tag, as a USB scanner or a person types it, is a tag too.

// The scan page shows the camera, or with ?asset=<id> the asset just
// scanned, so Back returns to the camera.
export const SCAN_PATH = "/scan";
export const SCAN_ASSET_PARAM = "asset";
export const SCAN_MODE_PARAM = "mode";

export function getScannedAssetPath(assetId: number): string {
  return `${SCAN_PATH}?${new URLSearchParams({ [SCAN_ASSET_PARAM]: String(assetId) })}`;
}

// Open shows each asset as it is scanned; Batch collects them into a list,
// to check out, check in or print together. Open has the plain path.
export const scanModes = [
  {
    slug: "open",
    label: "One by one",
    hint: "Each scan opens that asset, to see it or check it in or out.",
  },
  {
    slug: "batch",
    label: "Batch",
    hint: "Each scan adds the asset to a list, to check out, check in or print them all at once.",
  },
] as const;

export type ScanMode = (typeof scanModes)[number]["slug"];

export function getScanMode(value: string | undefined): ScanMode {
  return scanModes.find((mode) => mode.slug === value)?.slug ?? "open";
}

export function getScanModePath(mode: ScanMode): string {
  return mode === "open"
    ? SCAN_PATH
    : `${SCAN_PATH}?${new URLSearchParams({ [SCAN_MODE_PARAM]: mode })}`;
}

export type ScannedLabel =
  { kind: "tag"; assetTag: string } | { kind: "legacy"; snipeId: number };

const TAG_PATH = /^\/a\/([^/]+)\/?$/;
const LEGACY_PATH = /^\/hardware\/(\d+)\/?$/;
// e.g. PC-00123, CAM-00004, and the tags kept from Snipe-IT such as WS-00012.
const BARE_TAG = /^[A-Za-z]{2,4}-\d+$/;

// Null when the text is not an asset label, e.g. another QR code.
export function parseScannedLabel(text: string): ScannedLabel | null {
  const value = text.trim();
  const url = parseUrl(value);
  if (!url) {
    return BARE_TAG.test(value) ? { kind: "tag", assetTag: value } : null;
  }

  const tag = TAG_PATH.exec(url.pathname)?.[1];
  if (tag) {
    const assetTag = decodePathSegment(tag);
    return assetTag ? { kind: "tag", assetTag } : null;
  }
  const snipeId = Number(LEGACY_PATH.exec(url.pathname)?.[1]);
  return Number.isSafeInteger(snipeId) && snipeId > 0
    ? { kind: "legacy", snipeId }
    : null;
}

function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

function decodePathSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}
