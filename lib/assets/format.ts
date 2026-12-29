import {
  getAssetTypeConfig,
  type AssignTarget,
} from "@/lib/assets/asset-types";
import type { AssetListItem } from "@/lib/assets/queries";
import type { AssetType, StatusType } from "@/lib/generated/prisma/enums";

type AssetIdentity = Pick<AssetListItem, "id" | "assetTag" | "name" | "model">;
type AssetModelName = Pick<
  NonNullable<AssetListItem["model"]>,
  "name" | "manufacturer"
>;
export type AssetAssignment = Pick<
  AssetListItem,
  "type" | "assignedTo" | "company" | "location"
>;
type AssetWithStatus = AssetAssignment & Pick<AssetListItem, "status">;

export type DisplayStatus = { label: string; color: string };

// "Assigned" is derived from the assignment, not stored as a status label.
export const ASSIGNED_STATUS: DisplayStatus = {
  label: "Assigned",
  color: "#0018CC",
};

// What a device is, in a word, for printed acts: its type, e.g. "PC" or
// "Monitor". Only "Other" says it with its model's category (e.g. "Card
// reader"); elsewhere categories are inventory groups such as "Personal
// Computers", not names for one device.
export function getAssetKind(asset: {
  type: AssetType;
  model: { category: { name: string } } | null;
}): string {
  const { singularLabel } = getAssetTypeConfig(asset.type);
  if (asset.type !== "OTHER") return singularLabel;
  return asset.model?.category.name ?? singularLabel;
}

// Labeled assets are known by their tag, VMs by their name, phones by their model.
export function getAssetDisplayName(asset: AssetIdentity): string {
  return (
    asset.assetTag ??
    asset.name ??
    formatModelName(asset.model) ??
    `#${asset.id}`
  );
}

// The line under the asset's name, e.g. "Dell Latitude 5440 · WS-00007";
// whatever is already the name is left out. Empty when nothing is left.
export function getAssetSubtitle(asset: AssetIdentity): string {
  const title = getAssetDisplayName(asset);
  return [formatModelName(asset.model), asset.name]
    .filter((part) => part && part !== title)
    .join(" · ");
}

export function formatModelName(model: AssetModelName | null): string | null {
  if (!model) return null;
  return joinMakerAndModel(model.manufacturer, model.name) || null;
}

// e.g. "Dell Latitude 5440". Some makers put their name in the model itself
// (Intune reports HP's as "HP 250 G8 Notebook PC"), and the stored name must
// stay as Intune spells it to match the next sync, so the maker is left out
// here instead of showing "HP HP 250 G8 Notebook PC".
export function joinMakerAndModel(
  manufacturer: string | null | undefined,
  model: string | null | undefined,
): string {
  if (!manufacturer || !model) return manufacturer || model || "";
  const named = model
    .toLowerCase()
    .startsWith(`${manufacturer.toLowerCase()} `);
  return named ? model : `${manufacturer} ${model}`;
}

const holderNames: Record<
  AssignTarget,
  (asset: AssetAssignment) => string | null
> = {
  user: (asset) => asset.assignedTo?.displayName ?? null,
  company: (asset) => asset.company?.name ?? null,
  location: (asset) => asset.location?.name ?? null,
};

// Who or where the asset is handed out to, per its type's assignTo.
export function getAssetHolder(asset: AssetAssignment): string | null {
  return holderNames[getAssetTypeConfig(asset.type).assignTo](asset);
}

// Database equivalent: assignedWhere in lib/assets/status-filters.ts.
export function isAssetAssigned(asset: AssetAssignment): boolean {
  return getAssetHolder(asset) !== null;
}

// A deployable asset that is handed out shows as "Assigned"; any other status
// (e.g. In repair) stays visible even while the asset is assigned.
export function getAssetDisplayStatus(asset: AssetWithStatus): DisplayStatus {
  if (asset.status.type === "DEPLOYABLE" && isAssetAssigned(asset)) {
    return ASSIGNED_STATUS;
  }
  return { label: asset.status.name, color: asset.status.color };
}

// Only an asset out of use (In repair, Broken) has a problem written; back in
// use or archived, it is cleared.
export function keepsProblem(statusType: StatusType): boolean {
  return statusType === "UNDEPLOYABLE";
}

// Why an asset cannot be checked out now, or null when it can. Only assets
// ready to hand out (In stock, In storage) can; one in repair or archived not.
export function getCheckoutBlocker(asset: AssetWithStatus): string | null {
  if (isAssetAssigned(asset)) return "It is already checked out.";
  if (asset.status.type !== "DEPLOYABLE") {
    return `${asset.status.name} assets cannot be checked out.`;
  }
  return null;
}

// Serials as compared between Intune, Snipe-IT and the forms: "pf3a 1bcd"
// and "PF3A1BCD" are the same device.
export function normalizeSerial(serial: string): string {
  return serial.replace(/\s+/g, "").toUpperCase();
}

// Linked to an Intune device by the sync (found by its serial), whether it
// was added by hand, migrated from Snipe-IT or created from Intune.
export function isIntuneManaged(asset: { intuneId: string | null }): boolean {
  return asset.intuneId !== null;
}

type IntuneDeviceLink = {
  intuneId: string | null;
  intuneTenantId: string | null;
  missingInIntune: boolean;
};

// The device can be asked to check in: it is still in Intune, and the sync
// has noted which tenant it is enrolled in.
export function canRequestIntuneCheckIn<T extends IntuneDeviceLink>(
  asset: T,
): asset is T & { intuneId: string; intuneTenantId: string } {
  return (
    asset.intuneId !== null &&
    asset.intuneTenantId !== null &&
    !asset.missingInIntune
  );
}

// joinOsName("Windows", "10.0.26100") → "Windows 10.0.26100"
export function joinOsName(
  system: string | null,
  version: string | null,
): string | null {
  return [system, version].filter(Boolean).join(" ") || null;
}

// Every system of a device, a dual-boot PC's second one after its first:
// "Windows 10.0.26100 · Linux (ubuntu) 22.04".
export function formatOperatingSystem(
  asset: Pick<
    AssetListItem,
    | "operatingSystem"
    | "osVersion"
    | "secondaryOperatingSystem"
    | "secondaryOsVersion"
  >,
): string | null {
  const systems = [
    joinOsName(asset.operatingSystem, asset.osVersion),
    joinOsName(asset.secondaryOperatingSystem, asset.secondaryOsVersion),
  ].filter(Boolean);
  return systems.length > 0 ? systems.join(" · ") : null;
}

type IntuneHolderFields = {
  type: AssetListItem["type"];
  intunePrimaryUser: string | null;
  assignedTo: { email: string } | null;
  status: { type: AssetListItem["status"]["type"] };
};

// What else decides it for a device nobody holds.
export type IntuneUserContext = {
  // Intune's primary user is an employee here who has not left.
  isActiveEmployee: boolean;
  // Emails of everyone it was checked out to or back from (pastHoldersSelect).
  pastHolders: readonly string[];
};

// Whether Intune's primary user is worth suggesting as the holder. Only for
// types held by people; the sync never changes the holder itself.
// - Someone else holds the device: always.
// - Nobody does, while it could be checked out (one at the service keeps its
//   Intune user, and that is fine): Intune keeps the last user until someone
//   else signs in, so a device back in stock still names who returned it, or
//   a leaver after offboarding. Only someone who works here and never had
//   it counts.
export function isIntuneHolderMismatch(
  asset: IntuneHolderFields,
  { isActiveEmployee, pastHolders }: IntuneUserContext,
): boolean {
  if (!asset.intunePrimaryUser) return false;
  if (getAssetTypeConfig(asset.type).assignTo !== "user") return false;
  if (asset.assignedTo) {
    return asset.assignedTo.email !== asset.intunePrimaryUser;
  }
  const intuneUser = asset.intunePrimaryUser.toLowerCase();
  return (
    asset.status.type === "DEPLOYABLE" &&
    isActiveEmployee &&
    !pastHolders.some((email) => email.toLowerCase() === intuneUser)
  );
}

const DAY = 86_400_000;

// Days of warranty left: 0 on its last day, below 0 once it has ended. The
// end is a plain date (UTC midnight), so today is taken as one too.
export function getWarrantyDaysLeft(
  warrantyEnd: Date,
  now: Date = new Date(),
): number {
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  return Math.round((warrantyEnd.getTime() - today) / DAY);
}
