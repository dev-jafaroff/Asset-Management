import { withHeldAccessories } from "@/lib/accessories/queries";
import {
  getPastHolderEmails,
  listAssetEvents,
  parseFieldChanges,
  pastHoldersSelect,
  type AssetEventWithAsset,
} from "@/lib/assets/asset-detail";
import { assetFormFieldLabels } from "@/lib/assets/asset-form";
import { assetTypeConfigs } from "@/lib/assets/asset-types";
import {
  getAssetDisplayStatus,
  getWarrantyDaysLeft,
  isIntuneHolderMismatch,
} from "@/lib/assets/format";
import { assetListSelect, listStatusLabels } from "@/lib/assets/queries";
import { buildStatusTabs, toStatusSlug } from "@/lib/assets/status-filters";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { AssetType } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { holdsItemsWhere } from "@/lib/users/queries";
import { daysBetween } from "@/lib/utils";

// ─── Assets by type ──────────────────────────────────────────────────────────

// One status of one type, e.g. 13 PCs "In storage".
export type TypeStatusCount = {
  // The status tab of the type's list, e.g. "in-storage".
  slug: string;
  label: string;
  color: string;
  count: number;
};

export type TypeBreakdown = {
  type: AssetType;
  // Assets still in use; archived ones are not counted.
  total: number;
  // In the order of the list's status tabs, with assets only.
  statuses: TypeStatusCount[];
  // Archived statuses (e.g. Written off), shown apart from those in use.
  archived: TypeStatusCount[];
};

// Every type with its assets per status, as the lists show it ("Assigned"
// for a deployable asset that is handed out). Archived assets are kept
// apart: they are no longer in use, but still worth seeing.
export async function listTypeBreakdowns(): Promise<TypeBreakdown[]> {
  const [assets, statusLabels] = await Promise.all([
    prisma.asset.findMany({
      select: {
        type: true,
        status: assetListSelect.status,
        assignedTo: assetListSelect.assignedTo,
        company: assetListSelect.company,
        location: assetListSelect.location,
      },
    }),
    listStatusLabels(),
  ]);
  const tabOrder = buildStatusTabs(statusLabels).map((tab) => tab.slug);

  return assetTypeConfigs.map((config) => {
    const inUse = new Map<string, TypeStatusCount>();
    const archived = new Map<string, TypeStatusCount>();
    for (const asset of assets) {
      if (asset.type !== config.type) continue;
      const counts = asset.status.type === "ARCHIVED" ? archived : inUse;
      const status = getAssetDisplayStatus(asset);
      const slug = toStatusSlug(status.label);
      const known = counts.get(slug);
      if (known) known.count++;
      else counts.set(slug, { slug, ...status, count: 1 });
    }
    const inTabOrder = (counts: Map<string, TypeStatusCount>) =>
      [...counts.values()].sort(
        (a, b) => tabOrder.indexOf(a.slug) - tabOrder.indexOf(b.slug),
      );
    const statuses = inTabOrder(inUse);
    return {
      type: config.type,
      total: statuses.reduce((sum, status) => sum + status.count, 0),
      statuses,
      archived: inTabOrder(archived),
    };
  });
}

// ─── Needs attention ─────────────────────────────────────────────────────────

// An asset out of use (e.g. "In repair") for longer than this is flagged.
export const LONG_UNAVAILABLE_DAYS = 14;

// What a dashboard list needs to name and link an asset.
const attentionAssetSelect = {
  id: true,
  type: true,
  assetTag: true,
  name: true,
  createdAt: true,
  model: assetListSelect.model,
  status: { select: { name: true } },
} satisfies Prisma.AssetSelect;

type AttentionAsset = Prisma.AssetGetPayload<{
  select: typeof attentionAssetSelect;
}>;

export type UnavailableAsset = AttentionAsset & { days: number };

// When the asset got its current status: the latest history entry that set
// it, e.g. "Status: In stock → In repair". One created with it has none, so
// its creation counts. Not updatedAt, which any edit moves.
function getStatusSince(
  asset: AttentionAsset,
  events: { createdAt: Date; changes: Prisma.JsonValue }[],
): Date {
  const setStatus = events.find((event) =>
    parseFieldChanges(event.changes).some(
      (change) =>
        change.field === assetFormFieldLabels.statusId &&
        change.to === asset.status.name,
    ),
  );
  return setStatus?.createdAt ?? asset.createdAt;
}

// Assets out of use (In repair, or another UNDEPLOYABLE status) for more than
// LONG_UNAVAILABLE_DAYS, longest first.
export async function listLongUnavailableAssets(
  now: Date = new Date(),
): Promise<UnavailableAsset[]> {
  const assets = await prisma.asset.findMany({
    where: { status: { type: "UNDEPLOYABLE" } },
    select: {
      ...attentionAssetSelect,
      // Only entries that can change the status, newest first.
      events: {
        where: { type: { in: ["UPDATED", "CHECKIN"] } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { createdAt: true, changes: true },
      },
    },
  });

  return assets
    .map(({ events, ...asset }) => ({
      ...asset,
      days: daysBetween(getStatusSince(asset, events), now),
    }))
    .filter((asset) => asset.days > LONG_UNAVAILABLE_DAYS)
    .sort((a, b) => b.days - a.days);
}

const inactiveHolderSelect = {
  id: true,
  displayName: true,
  department: true,
  _count: { select: { assignedAssets: true } },
} satisfies Prisma.UserSelect;

export type InactiveHolder = Prisma.UserGetPayload<{
  select: typeof inactiveHolderSelect;
}> & { heldAccessories: number };

// People who left but still hold assets or accessories: to be taken back
// (offboarding).
export async function listInactiveHolders(): Promise<InactiveHolder[]> {
  const people = await prisma.user.findMany({
    where: { isActive: false, ...holdsItemsWhere },
    select: inactiveHolderSelect,
    orderBy: { displayName: "asc" },
  });
  return withHeldAccessories(people);
}

// A handed-out device that has not been in touch with Intune for longer is
// probably not used: left in a drawer, or with someone who no longer needs it.
export const NOT_SEEN_IN_INTUNE_DAYS = 30;

export type NotSeenInIntuneAsset = AttentionAsset & {
  days: number;
  assignedTo: { displayName: string } | null;
};

// Handed-out devices Intune last heard from more than NOT_SEEN_IN_INTUNE_DAYS
// ago, longest first. lastIntuneSync is the device's own last check-in with
// Intune, not the time of our sync. One Intune no longer finds is listed
// under Missing in Intune instead.
export async function listNotSeenInIntune(
  now: Date = new Date(),
): Promise<NotSeenInIntuneAsset[]> {
  const cutoff = new Date(now.getTime() - NOT_SEEN_IN_INTUNE_DAYS * 86_400_000);
  const assets = await prisma.asset.findMany({
    where: {
      assignedToId: { not: null },
      missingInIntune: false,
      lastIntuneSync: { lt: cutoff },
      status: { type: { not: "ARCHIVED" } },
    },
    select: {
      ...attentionAssetSelect,
      lastIntuneSync: true,
      assignedTo: { select: { displayName: true } },
    },
    orderBy: { lastIntuneSync: "asc" },
  });
  return assets.map(({ lastIntuneSync, ...asset }) => ({
    ...asset,
    days: lastIntuneSync ? daysBetween(lastIntuneSync, now) : 0,
  }));
}

// A warranty ending within this many days is flagged, so a repair can still
// be claimed under it or a replacement planned.
export const WARRANTY_ENDING_DAYS = 30;

export type WarrantyEndingAsset = AttentionAsset & { daysLeft: number };

// Assets whose warranty ends within WARRANTY_ENDING_DAYS, soonest first.
// Ended warranties are left out: most older devices have one, and the asset
// page still shows it.
export async function listWarrantyEndingSoon(
  now: Date = new Date(),
): Promise<WarrantyEndingAsset[]> {
  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const last = new Date(today.getTime() + WARRANTY_ENDING_DAYS * 86_400_000);
  const assets = await prisma.asset.findMany({
    where: {
      warrantyEnd: { gte: today, lte: last },
      status: { type: { not: "ARCHIVED" } },
    },
    select: { ...attentionAssetSelect, warrantyEnd: true },
    orderBy: { warrantyEnd: "asc" },
  });
  return assets.map(({ warrantyEnd, ...asset }) => ({
    ...asset,
    daysLeft: warrantyEnd ? getWarrantyDaysLeft(warrantyEnd, now) : 0,
  }));
}

// Devices the Intune sync no longer finds, e.g. wiped or removed there.
export function listMissingInIntune(): Promise<AttentionAsset[]> {
  return prisma.asset.findMany({
    where: { missingInIntune: true, status: { type: { not: "ARCHIVED" } } },
    select: attentionAssetSelect,
    orderBy: [{ assetTag: "asc" }, { id: "asc" }],
  });
}

// Assets the last Intune sync found a problem with, e.g. a serial that
// differs from the Intune device named after the tag.
export function listIntuneSyncProblems(): Promise<
  (AttentionAsset & { intuneSyncProblem: string | null })[]
> {
  return prisma.asset.findMany({
    where: {
      intuneSyncProblem: { not: null },
      status: { type: { not: "ARCHIVED" } },
    },
    select: { ...attentionAssetSelect, intuneSyncProblem: true },
    orderBy: [{ assetTag: "asc" }, { id: "asc" }],
  });
}

export type IntuneHolderMismatch = AttentionAsset & {
  // Intune's primary user: their name when they work here, else the email.
  intuneUser: string;
};

// Devices whose Intune primary user is not who holds them here
// (isIntuneHolderMismatch), to check out to the right person.
export async function listIntuneHolderMismatches(): Promise<
  IntuneHolderMismatch[]
> {
  const assets = await prisma.asset.findMany({
    where: {
      intunePrimaryUser: { not: null },
      missingInIntune: false,
      status: { type: { not: "ARCHIVED" } },
    },
    select: {
      ...attentionAssetSelect,
      intunePrimaryUser: true,
      assignedTo: { select: { email: true } },
      status: { select: { name: true, type: true } },
      events: pastHoldersSelect,
    },
    orderBy: [{ assetTag: "asc" }, { id: "asc" }],
  });
  const users = await prisma.user.findMany({
    where: {
      email: { in: assets.flatMap((asset) => asset.intunePrimaryUser ?? []) },
    },
    select: { email: true, displayName: true, isActive: true },
  });
  const usersByEmail = new Map(users.map((user) => [user.email, user]));
  return assets.flatMap(({ events, ...asset }) => {
    const intuneUser = usersByEmail.get(asset.intunePrimaryUser ?? "");
    const context = {
      isActiveEmployee: intuneUser?.isActive ?? false,
      pastHolders: getPastHolderEmails(events),
    };
    if (!isIntuneHolderMismatch(asset, context)) return [];
    return {
      ...asset,
      intuneUser: intuneUser?.displayName ?? asset.intunePrimaryUser ?? "",
    };
  });
}

// ─── Recent activity ─────────────────────────────────────────────────────────

const RECENT_ACTIVITY_COUNT = 10;

// The latest things people did, newest first. Intune sync is left out: once
// it runs it writes many entries a day and would push people's actions off.
export function listRecentActivity(): Promise<AssetEventWithAsset[]> {
  return listAssetEvents({ type: { not: "SYNC" } }, RECENT_ACTIVITY_COUNT);
}
