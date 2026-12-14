import type { AssetType } from "@/lib/generated/prisma/enums";

// How Snipe-IT's data maps onto ours: the decisions, in one place. Names are
// as Snipe-IT shows them (npm run snipeit:inspect lists them). A name not
// listed here stops the migration, so nothing is guessed.

// Snipe-IT category → our asset type.
const typeByCategory: Record<string, AssetType> = {
  "Personal Computers": "PC",
  WorkStations: "PC",
  Monitors: "MONITOR",
  Printers: "PRINTER",
  // Split by model below; switches, the gateway and the door reader stay Other.
  "Network Devices": "OTHER",
  Servers: "OTHER",
  Storages: "OTHER",
  TV: "OTHER",
  UPS: "OTHER",
  "Video Conferencing System": "OTHER",
};

// Snipe-IT model → our asset type, where the category is too broad.
const typeByModel: Record<string, AssetType> = {
  "AC LR": "ACCESS_POINT",
  "AC Lite": "ACCESS_POINT",
  "U6 Lite": "ACCESS_POINT",
  "G3 Flex": "CAMERA",
  "G5 Dome Ultra": "CAMERA",
};

// null when the category is not mapped.
export function getAssetType(
  category: string,
  model: string | null,
): AssetType | null {
  return (model && typeByModel[model]) || typeByCategory[category] || null;
}

// Snipe-IT tag series that were renamed: mini PCs were labeled MP-, and are
// the MPC- series of PCs here (lib/assets/asset-types.ts).
const renamedTagPrefixes: Record<string, string> = {
  "MP-": "MPC-",
};

// The tag as it is here: Snipe-IT's, with a renamed series' new prefix.
export function getAssetTag(snipeTag: string | null): string | null {
  if (!snipeTag) return null;
  const old = Object.keys(renamedTagPrefixes).find((prefix) =>
    snipeTag.toUpperCase().startsWith(prefix),
  );
  return old ? renamedTagPrefixes[old] + snipeTag.slice(old.length) : snipeTag;
}

// Snipe-IT status label → ours (prisma/seed.ts). Who holds an asset is
// kept apart from its status, as Snipe-IT's "Deployed" is. In Snipe-IT,
// Pending held the devices sent out for repair, and Broken the broken ones
// kept in the office.
const statusByName: Record<string, string> = {
  "Ready to Deploy": "In stock",
  Broken: "Broken",
  Pending: "In repair",
  Archived: "Archived",
};

export function getStatusName(snipeStatus: string): string | null {
  return statusByName[snipeStatus] ?? null;
}

// Snipe-IT manufacturers that mean "not known"; stored as none.
const unknownManufacturers = new Set(["Unknown"]);

export function getManufacturer(name: string | null): string | null {
  return name && !unknownManufacturers.has(name) ? name : null;
}
