import { ApiError } from "@/lib/api/api-handler";
import { getCheckinOptions } from "@/lib/assets/asset-form-options";
import { assetTypeConfigs, hasAssetTag } from "@/lib/assets/asset-types";
import { formatModelName, getAssetDisplayStatus } from "@/lib/assets/format";
import { assetListSelect, type AssetListItem } from "@/lib/assets/queries";
import type { AssetType } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import {
  findUserDetail,
  getReceivedAt,
  type UserAccessory,
} from "@/lib/users/queries";

// Assets and accessories as the API returns them (docs/api.yaml): plain
// names, no database ids, so the caller depends on nothing but the labels.

export type ApiAsset = {
  assetTag: string | null;
  type: AssetType;
  name: string | null;
  model: string | null;
  category: string | null;
  serial: string | null;
  status: string;
};

export function toApiAsset(asset: AssetListItem): ApiAsset {
  return {
    assetTag: asset.assetTag,
    type: asset.type,
    name: asset.name,
    model: formatModelName(asset.model),
    category: asset.model?.category.name ?? null,
    serial: asset.serial,
    // As AMS shows it: "Assigned" while a ready asset is handed out.
    status: getAssetDisplayStatus(asset).label,
  };
}

function toApiAccessory(assignment: UserAccessory) {
  return {
    name: assignment.accessory.name,
    category: assignment.accessory.category.name,
    quantity: assignment.quantity,
    assignedAt: assignment.assignedAt,
  };
}

// Everything the person holds: their assets (with when they got each) and
// accessories.
export async function getHeldItems(userId: number) {
  const detail = await findUserDetail(userId);
  if (!detail) throw new ApiError(404, "This person no longer exists.");
  return {
    assets: detail.assignedAssets.map((asset) => ({
      ...toApiAsset(asset),
      checkedOutAt: getReceivedAt(asset),
    })),
    accessories: detail.accessories.map(toApiAccessory),
  };
}

// The status taken-back assets get: the one named (any case), or the one the
// checkin dialog starts with ("In storage") when none is.
export async function getCheckinStatusId(name?: string): Promise<number> {
  if (!name) {
    const { defaultStatusId } = await getCheckinOptions();
    if (defaultStatusId === null) {
      throw new ApiError(400, "No status to check in to: send one.");
    }
    return defaultStatusId;
  }
  const status = await prisma.statusLabel.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
    select: { id: true },
  });
  if (!status) {
    const names = await prisma.statusLabel.findMany({
      select: { name: true },
      orderBy: { id: "asc" },
    });
    throw new ApiError(
      400,
      `No status is named ${name}. Known: ${names.map((s) => s.name).join(", ")}.`,
    );
  }
  return status.id;
}

// ─── Handing out ─────────────────────────────────────────────────────────────

// The types the API hands out: a person's, and labeled, as it finds them by
// tag (PCs and monitors; not phones).
const personTypes = assetTypeConfigs
  .filter((config) => config.assignTo === "user" && hasAssetTag(config.type))
  .map((config) => config.type);

// The ?type= of the available list, e.g. "PC"; all person types when empty.
export function parsePersonType(value: string | null): AssetType[] {
  if (!value) return personTypes;
  const type = personTypes.find((known) => known === value.toUpperCase());
  if (!type) {
    throw new ApiError(400, `type must be one of ${personTypes.join(", ")}.`);
  }
  return [type];
}

// Assets ready to hand to a person: In stock or In storage, and not checked
// out.
export async function listAvailableAssets(
  types: AssetType[],
): Promise<ApiAsset[]> {
  const assets = await prisma.asset.findMany({
    where: {
      type: { in: types },
      assignedToId: null,
      status: { type: "DEPLOYABLE" },
    },
    select: assetListSelect,
    orderBy: [{ type: "asc" }, { assetTag: "asc" }],
  });
  return assets.map(toApiAsset);
}

// The asset with this tag, e.g. "pc-00042" finds PC-00042; 404 when none.
export async function getTaggedAssetId(assetTag: string): Promise<number> {
  const asset = await prisma.asset.findUnique({
    where: { assetTag: assetTag.trim().toUpperCase() },
    select: { id: true },
  });
  if (!asset) throw new ApiError(404, `No asset has the tag ${assetTag}.`);
  return asset.id;
}

// The asset after a change, as the response returns it.
export async function getApiAsset(assetId: number): Promise<ApiAsset> {
  const asset = await prisma.asset.findUniqueOrThrow({
    where: { id: assetId },
    select: assetListSelect,
  });
  return toApiAsset(asset);
}
