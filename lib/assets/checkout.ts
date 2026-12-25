import {
  getChangedFields,
  getProblemChanges,
  recordAssetCheckin,
  recordAssetCheckout,
  recordAssetUpdate,
} from "@/lib/assets/asset-events";
import { assetFormFieldLabels } from "@/lib/assets/asset-form";
import {
  getAssetTypeConfig,
  type AssignTarget,
} from "@/lib/assets/asset-types";
import {
  getCheckoutBlocker,
  isAssetAssigned,
  keepsProblem,
} from "@/lib/assets/format";
import { getAssetSaveConflict } from "@/lib/assets/queries";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { StatusType } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

// Checkout, checkin and status changes of one asset, shared by its page,
// bulk actions and, later, scanning and offboarding on the user page.

// Everything the rules and the history entry need.
const assignmentSelect = {
  id: true,
  type: true,
  status: { select: { id: true, name: true, type: true, color: true } },
  assignedTo: { select: { id: true, displayName: true, email: true } },
  company: { select: { id: true, name: true } },
  location: { select: { id: true, name: true } },
  problem: true,
} satisfies Prisma.AssetSelect;

// The column that holds the holder, per the type's assignTo.
const holderData: Record<
  AssignTarget,
  (holderId: number | null) => Prisma.AssetUncheckedUpdateInput
> = {
  user: (holderId) => ({ assignedToId: holderId }),
  company: (holderId) => ({ companyId: holderId }),
  location: (holderId) => ({ locationId: holderId }),
};

type AssetChange = {
  assetId: number;
  // Null until sign-in exists (see lib/current-user.ts).
  actorId: number | null;
  note: string | null;
};

// Why a change was refused, as shown to the user; null when done.
export type AssetChangeResult = string | null;

// What a checkout or checkin dialog shows when it cannot be saved: a message
// for the whole dialog, or one under a field (holderId, statusId, note).
export type AssignmentErrors = {
  message?: string;
  fields?: Record<string, string>;
};

// ─── Problem ─────────────────────────────────────────────────────────────────

// Null when the status is gone, e.g. deleted a moment ago.
async function getStatusType(
  tx: Prisma.TransactionClient,
  statusId: number,
): Promise<StatusType | null> {
  const status = await tx.statusLabel.findUnique({
    where: { id: statusId },
    select: { type: true },
  });
  return status?.type ?? null;
}

// Whether an asset given this status keeps its problem (for the edit form).
export async function statusKeepsProblem(
  tx: Prisma.TransactionClient,
  statusId: number,
): Promise<boolean> {
  const statusType = await getStatusType(tx, statusId);
  return statusType !== null && keepsProblem(statusType);
}

// The problem after a status change: the one typed, else the one it had,
// while the status keeps one; none otherwise.
function getNextProblem(
  statusType: StatusType,
  current: string | null,
  typed?: string | null,
): string | null {
  if (!keepsProblem(statusType)) return null;
  return typed ?? current;
}

// ─── Changes ─────────────────────────────────────────────────────────────────

// Runs one change; refusals by the database (e.g. a person removed a moment
// ago) come back as a message too.
async function runAssetChange(
  change: (tx: Prisma.TransactionClient) => Promise<AssetChangeResult>,
): Promise<AssetChangeResult> {
  try {
    return await prisma.$transaction(change);
  } catch (error) {
    const conflict = getAssetSaveConflict(error);
    if (conflict) return conflict;
    throw error;
  }
}

// Hands the asset to a person, company or location (per its type).
// `assignTo` is the kind of holder chosen; when given, an asset of a type
// that goes to another kind is refused, e.g. a VM given to a person.
export function checkOutAsset({
  assetId,
  actorId,
  note,
  holderId,
  assignTo: chosen,
}: AssetChange & {
  holderId: number;
  assignTo?: AssignTarget;
}): Promise<AssetChangeResult> {
  return runAssetChange(async (tx) => {
    const asset = await tx.asset.findUnique({
      where: { id: assetId },
      select: assignmentSelect,
    });
    if (!asset) return "This asset no longer exists.";
    const blocker = getCheckoutBlocker(asset);
    if (blocker) return blocker;

    const { assignTo, label } = getAssetTypeConfig(asset.type);
    if (chosen && chosen !== assignTo) {
      return `${label} go to a ${assignTo}, not a ${chosen}.`;
    }
    const checkedOut = await tx.asset.update({
      where: { id: assetId },
      data: holderData[assignTo](holderId),
      select: assignmentSelect,
    });
    await recordAssetCheckout(tx, { asset: checkedOut, actorId, note });
    return null;
  });
}

type AssignmentState = Prisma.AssetGetPayload<{
  select: typeof assignmentSelect;
}>;

// Clears the holder, sets the status (and so the problem) and writes the
// CHECKIN event.
async function takeBack(
  tx: Prisma.TransactionClient,
  asset: AssignmentState,
  {
    actorId,
    note,
    statusId,
    statusType,
  }: Omit<AssetChange, "assetId"> & {
    statusId: number;
    statusType: StatusType;
  },
): Promise<void> {
  const { assignTo } = getAssetTypeConfig(asset.type);
  const checkedIn = await tx.asset.update({
    where: { id: asset.id },
    data: {
      ...holderData[assignTo](null),
      statusId,
      problem: getNextProblem(statusType, asset.problem),
    },
    select: assignmentSelect,
  });
  await recordAssetCheckin(tx, {
    before: asset,
    after: checkedIn,
    actorId,
    note,
  });
}

// Takes the asset back and gives it the chosen status, e.g. "In storage".
// `fromUserId` is the person it is taken from, when that is what was asked
// (e.g. "check in all" on their page); it is refused if someone else has it.
export function checkInAsset({
  assetId,
  actorId,
  note,
  statusId,
  fromUserId,
}: AssetChange & {
  statusId: number;
  fromUserId?: number;
}): Promise<AssetChangeResult> {
  return runAssetChange(async (tx) => {
    const asset = await tx.asset.findUnique({
      where: { id: assetId },
      select: assignmentSelect,
    });
    if (!asset) return "This asset no longer exists.";
    if (!isAssetAssigned(asset)) return "It is not checked out.";
    if (fromUserId !== undefined && asset.assignedTo?.id !== fromUserId) {
      return "It is no longer checked out to them.";
    }
    const statusType = await getStatusType(tx, statusId);
    if (!statusType) return "This status no longer exists.";

    await takeBack(tx, asset, { actorId, note, statusId, statusType });
    return null;
  });
}

// Gives the asset another status, e.g. "In repair", and writes it to the
// history. A handed-out asset keeps its holder, unless the status takes it
// out of use (an ARCHIVED one: Lost, Stolen, Written off, Archived): then it
// is checked in with that status, so the history says whose it was.
// `problem` is what is wrong with it, typed with an In repair or Broken
// status; left out, the asset keeps the one it had.
export function changeAssetStatus({
  assetId,
  actorId,
  note,
  statusId,
  problem,
}: AssetChange & {
  statusId: number;
  problem?: string | null;
}): Promise<AssetChangeResult> {
  return runAssetChange(async (tx) => {
    const asset = await tx.asset.findUnique({
      where: { id: assetId },
      select: assignmentSelect,
    });
    if (!asset) return "This asset no longer exists.";
    const statusType = await getStatusType(tx, statusId);
    if (!statusType) return "This status no longer exists.";
    if (statusType === "ARCHIVED" && isAssetAssigned(asset)) {
      await takeBack(tx, asset, { actorId, note, statusId, statusType });
      return null;
    }

    const changed = await tx.asset.update({
      where: { id: assetId },
      data: {
        statusId,
        problem: getNextProblem(statusType, asset.problem, problem),
      },
      select: assignmentSelect,
    });
    // Nothing is written when it already had this status.
    await recordAssetUpdate(tx, {
      assetId,
      actorId,
      note,
      changes: getChangedFields([
        {
          field: assetFormFieldLabels.statusId,
          from: asset.status.name,
          to: changed.status.name,
        },
        ...getProblemChanges(asset.problem, changed.problem),
      ]),
    });
    return null;
  });
}

// Writes what is wrong with an asset out of use, from the repair list.
// Empty clears it.
export function setAssetProblem({
  assetId,
  actorId,
  problem,
}: Omit<AssetChange, "note"> & {
  problem: string | null;
}): Promise<AssetChangeResult> {
  return runAssetChange(async (tx) => {
    const asset = await tx.asset.findUnique({
      where: { id: assetId },
      select: { problem: true, status: { select: { name: true, type: true } } },
    });
    if (!asset) return "This asset no longer exists.";
    if (!keepsProblem(asset.status.type)) {
      return `${asset.status.name} assets have no problem to write.`;
    }

    await tx.asset.update({ where: { id: assetId }, data: { problem } });
    await recordAssetUpdate(tx, {
      assetId,
      actorId,
      note: null,
      changes: getProblemChanges(asset.problem, problem),
    });
    return null;
  });
}
