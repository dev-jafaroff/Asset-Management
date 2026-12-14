import type { AssetType } from "@/lib/generated/prisma/enums";

// What an asset of this type is handed out to. Drives the derived "Assigned"
// status, the status tabs and the holder column, so no code checks types by name.
export const assignTargets = ["user", "company", "location"] as const;
export type AssignTarget = (typeof assignTargets)[number];

// A series of labels within a type: its tag prefix, and what the devices
// labeled with it are called (in a sentence), e.g. mini PCs are PCs labeled
// MPC-.
export type TagSeries = { prefix: string; label: string };

export type AssetTypeConfig = {
  type: AssetType;
  slug: string;
  label: string;
  singularLabel: string;
  // The labels of this type; the first is the usual one, which a new asset
  // gets. Empty for types without a label.
  tagSeries: readonly TagSeries[];
  assignTo: AssignTarget;
  // Every device of this type should be enrolled in Intune; one the sync has
  // not linked yet is marked "Not in Intune".
  enrolledInIntune?: boolean;
};

export const assetTypeConfigs: readonly AssetTypeConfig[] = [
  {
    type: "PC",
    slug: "pcs",
    label: "PCs",
    singularLabel: "PC",
    tagSeries: [
      { prefix: "PC-", label: "PC" },
      { prefix: "MPC-", label: "mini PC" },
    ],
    assignTo: "user",
    enrolledInIntune: true,
  },
  {
    type: "MONITOR",
    slug: "monitors",
    label: "Monitors",
    singularLabel: "Monitor",
    tagSeries: [{ prefix: "MN-", label: "monitor" }],
    assignTo: "user",
  },
  {
    type: "PRINTER",
    slug: "printers",
    label: "Printers",
    singularLabel: "Printer",
    // The series the Snipe-IT labels started.
    tagSeries: [{ prefix: "PR-", label: "printer" }],
    // Shared office printers stand in a room.
    assignTo: "location",
  },
  {
    type: "PHONE",
    slug: "phones",
    label: "Phones",
    singularLabel: "Phone",
    tagSeries: [],
    assignTo: "user",
  },
  {
    type: "VM",
    slug: "vms",
    label: "Virtual machines",
    singularLabel: "Virtual machine",
    tagSeries: [],
    // Many users share one VM.
    assignTo: "company",
  },
  {
    type: "ACCESS_POINT",
    slug: "access-points",
    label: "Access points",
    singularLabel: "Access point",
    tagSeries: [{ prefix: "AP-", label: "access point" }],
    // Installed at a location; network details live in UniFi.
    assignTo: "location",
  },
  {
    type: "CAMERA",
    slug: "cameras",
    label: "Cameras",
    singularLabel: "Camera",
    tagSeries: [{ prefix: "CAM-", label: "camera" }],
    assignTo: "location",
  },
  {
    type: "OTHER",
    slug: "other",
    label: "Other",
    singularLabel: "Other device",
    tagSeries: [{ prefix: "OT-", label: "other device" }],
    // Devices with only one or two of a kind, e.g. the server room card reader.
    // The model's category says what each one is; a kind that grows gets its own type.
    assignTo: "location",
  },
];

export const ASSETS_PATH = "/assets";

// CSV download of asset lists; ?type=pcs narrows it to one type.
export const ASSET_EXPORT_PATH = `${ASSETS_PATH}/export`;
export const ASSET_EXPORT_TYPE_PARAM = "type";
// Field of the form that exports selected assets, sent once per asset.
export const ASSET_EXPORT_ID_FIELD = "id";

// List page of one asset type, e.g. "/assets/pcs".
export function getAssetTypePath(slug: string): string {
  return `${ASSETS_PATH}/${slug}`;
}

// Form for a new asset of one type, e.g. "/assets/pcs/new".
export function getNewAssetPath(slug: string): string {
  return `${getAssetTypePath(slug)}/new`;
}

// Detail page of one asset, e.g. "/assets/pcs/7".
export function getAssetPath(type: AssetType, id: number): string {
  return `${getAssetTypePath(getAssetTypeConfig(type).slug)}/${id}`;
}

// Edit form of one asset, e.g. "/assets/pcs/7/edit".
export function getEditAssetPath(type: AssetType, id: number): string {
  return `${getAssetPath(type, id)}/edit`;
}

const TAG_SEQUENCE_DIGITS = 5;

// formatAssetTag("PC-", 7) → "PC-00007"
export function formatAssetTag(tagPrefix: string, sequence: number): string {
  return `${tagPrefix}${String(sequence).padStart(TAG_SEQUENCE_DIGITS, "0")}`;
}

// Whether assets of this type carry a label with a tag.
export function hasAssetTag(type: AssetType): boolean {
  return getAssetTypeConfig(type).tagSeries.length > 0;
}

// The series a tag belongs to, e.g. mini PC for "MPC-00004"; undefined for a
// tag outside the type's series (e.g. an old Snipe-IT one).
export function findTagSeries(
  type: AssetType,
  tag: string,
): TagSeries | undefined {
  return getAssetTypeConfig(type).tagSeries.find((series) =>
    tag.startsWith(series.prefix),
  );
}

export function getAssetTypeBySlug(slug: string): AssetTypeConfig | undefined {
  return assetTypeConfigs.find((config) => config.slug === slug);
}

export function getAssetTypeConfig(type: AssetType): AssetTypeConfig {
  const config = assetTypeConfigs.find((entry) => entry.type === type);
  if (!config) throw new Error(`Unknown asset type: ${type}`);
  return config;
}

// The singular label inside a sentence: "New virtual machine", but "New PC".
export function getAssetNoun(config: AssetTypeConfig): string {
  const { singularLabel } = config;
  return singularLabel === singularLabel.toUpperCase()
    ? singularLabel
    : singularLabel.charAt(0).toLowerCase() + singularLabel.slice(1);
}
