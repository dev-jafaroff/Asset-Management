import { ASSETS_PATH, getAssetTypeConfig } from "@/lib/assets/asset-types";
import { formatModelName } from "@/lib/assets/format";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { AssetType } from "@/lib/generated/prisma/enums";

// The act signed when devices out of use (In repair, Broken) go to the
// service company: one paper for all of them, each with its company, since
// the companies have their own contracts with the service. Printed from the
// selection of an asset list, like labels.

export const REPAIR_ACT_PATH = `${ASSETS_PATH}/repair-act`;
export const REPAIR_ACT_ID_PARAM = "id";

// e.g. "/assets/repair-act?id=7&id=9"
export function getRepairActPath(assetIds: number[]): string {
  const query = new URLSearchParams(
    assetIds.map((id) => [REPAIR_ACT_ID_PARAM, String(id)]),
  );
  return `${REPAIR_ACT_PATH}?${query}`;
}

// What a line of the act needs.
export const repairActSelect = {
  id: true,
  type: true,
  assetTag: true,
  name: true,
  serial: true,
  problem: true,
  model: {
    select: {
      name: true,
      manufacturer: true,
      category: { select: { name: true } },
    },
  },
  company: { select: { name: true } },
} satisfies Prisma.AssetSelect;

type RepairActAsset = Prisma.AssetGetPayload<{
  select: typeof repairActSelect;
}>;

// One line of the act's table.
export type RepairActItem = {
  id: number;
  type: AssetType;
  // The tag, or the name of an untagged device (phones, VMs).
  asset: string | null;
  // What it is, e.g. "Laptop" or "Monitor".
  item: string;
  model: string | null;
  serial: string | null;
  company: string | null;
  problem: string | null;
};

export function toRepairActItem(asset: RepairActAsset): RepairActItem {
  return {
    id: asset.id,
    type: asset.type,
    asset: asset.assetTag ?? asset.name,
    item:
      asset.model?.category.name ??
      getAssetTypeConfig(asset.type).singularLabel,
    model: formatModelName(asset.model),
    serial: asset.serial,
    company: asset.company?.name ?? null,
    problem: asset.problem,
  };
}
