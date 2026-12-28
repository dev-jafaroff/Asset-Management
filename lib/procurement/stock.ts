import type { AssignmentErrors } from "@/lib/assets/checkout";
import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  getItemChanges,
  itemChangeSelect,
  toItemStock,
  type ItemStock,
} from "@/lib/procurement/item-detail";
import type {
  NewProcurementItemData,
  ProcurementDisposalData,
  ProcurementItemData,
  ProcurementPurchaseData,
} from "@/lib/schemas/procurement";

type Saved<Result> = Promise<Result | { errors: AssignmentErrors }>;

const GONE: AssignmentErrors = { message: "This item no longer exists." };

// Refusals by the database, as the forms show them.
function getSaveConflict(error: unknown): AssignmentErrors | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return null;
  // One stock per product and company: a new batch goes to the item.
  if (error.code === "P2002") {
    return {
      fields: {
        name: "This company already has an item with this name. Add the purchase to it instead.",
      },
    };
  }
  if (error.code === "P2003") {
    return {
      message:
        "A chosen category, company, location or supplier no longer exists. Reload the page.",
    };
  }
  if (error.code === "P2025") return GONE;
  return null;
}

async function runSave<Result>(save: () => Promise<Result>): Saved<Result> {
  try {
    return await save();
  } catch (error) {
    const conflict = getSaveConflict(error);
    if (conflict) return { errors: conflict };
    throw error;
  }
}

// An item's stock, read under a row lock. Disposals take the lock first, so
// two people at once can never dispose of more than is left.
async function lockItemStock(
  tx: Prisma.TransactionClient,
  itemId: number,
): Promise<ItemStock | null> {
  const locked = await tx.$queryRaw<{ id: number }[]>`
    SELECT "id" FROM "ProcurementItem" WHERE "id" = ${itemId} FOR UPDATE
  `;
  if (locked.length === 0) return null;
  // One after the other: a transaction runs on one connection.
  const bought = await tx.procurementPurchase.aggregate({
    where: { itemId },
    _sum: { quantity: true },
  });
  const disposed = await tx.procurementDisposal.aggregate({
    where: { itemId },
    _sum: { quantity: true },
  });
  return toItemStock(bought._sum.quantity ?? 0, disposed._sum.quantity ?? 0);
}

// Adds an item with its first purchase and its "Created" entry, all or
// nothing. Both get one time, so history shows them in order.
export function createProcurementItem({
  data,
  actorId,
}: {
  data: NewProcurementItemData;
  actorId: number;
}): Saved<{ id: number }> {
  const {
    name,
    categoryId,
    companyId,
    locationId,
    note,
    purchaseNote,
    ...purchase
  } = data;
  const createdAt = new Date();
  return runSave(() =>
    prisma.procurementItem.create({
      data: {
        name,
        categoryId,
        companyId,
        locationId,
        note,
        purchases: {
          create: { ...purchase, note: purchaseNote, actorId, createdAt },
        },
        events: { create: { type: "CREATED", actorId, createdAt } },
      },
      select: { id: true },
    }),
  );
}

// Saves the edit form; the fields that changed go to the history.
export function updateProcurementItem({
  itemId,
  data,
  actorId,
}: {
  itemId: number;
  data: ProcurementItemData;
  actorId: number;
}): Saved<{ saved: true }> {
  return runSave(() =>
    prisma.$transaction(async (tx) => {
      const before = await tx.procurementItem.findUnique({
        where: { id: itemId },
        select: itemChangeSelect,
      });
      if (!before) return { errors: GONE };
      const after = await tx.procurementItem.update({
        where: { id: itemId },
        data,
        select: itemChangeSelect,
      });
      const changes = getItemChanges(before, after);
      if (changes.length > 0) {
        await tx.procurementEvent.create({
          data: { itemId, type: "UPDATED", actorId, changes },
        });
      }
      return { saved: true as const };
    }),
  );
}

// Another batch of an item: its stock grows by the quantity.
export function addProcurementPurchase({
  itemId,
  data,
  actorId,
}: {
  itemId: number;
  data: ProcurementPurchaseData;
  actorId: number;
}): Saved<{ saved: true }> {
  return runSave(async () => {
    await prisma.procurementPurchase.create({
      data: { ...data, itemId, actorId },
    });
    return { saved: true as const };
  });
}

// Takes some out of use for good, never more than is left.
export function disposeProcurementItems({
  itemId,
  data,
  actorId,
}: {
  itemId: number;
  data: ProcurementDisposalData;
  actorId: number;
}): Saved<{ saved: true }> {
  return runSave(() =>
    prisma.$transaction(async (tx) => {
      const stock = await lockItemStock(tx, itemId);
      if (!stock) return { errors: GONE };
      if (data.quantity > stock.inUse) {
        return {
          errors: {
            fields: {
              quantity:
                stock.inUse === 0
                  ? "None are left to dispose of."
                  : `Only ${stock.inUse} left.`,
            },
          },
        };
      }
      await tx.procurementDisposal.create({
        data: { ...data, itemId, actorId },
      });
      return { saved: true as const };
    }),
  );
}

// Removes an item entered by mistake (e.g. a test), with its purchases,
// disposals and history. Goods really gone are disposed of instead, which
// keeps the record.
export function deleteProcurementItem(
  itemId: number,
): Saved<{ deleted: true }> {
  return runSave(() =>
    prisma.$transaction(async (tx) => {
      // Locked first, so no purchase or disposal lands on it meanwhile.
      const stock = await lockItemStock(tx, itemId);
      if (!stock) return { errors: GONE };
      const where = { itemId };
      await tx.procurementEvent.deleteMany({ where });
      await tx.procurementDisposal.deleteMany({ where });
      await tx.procurementPurchase.deleteMany({ where });
      await tx.procurementItem.delete({ where: { id: itemId } });
      return { deleted: true as const };
    }),
  );
}
