import { notFound } from "next/navigation";
import { cache } from "react";
import { parseFieldChanges, type FieldChange } from "@/lib/assets/asset-detail";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { DisposalReason } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { formatPrice } from "@/lib/procurement/queries";
import { getPositiveIntParam } from "@/lib/search-params";
import { formatDate } from "@/lib/utils";

// ─── Item ────────────────────────────────────────────────────────────────────

const person = { select: { id: true, displayName: true } } as const;

const itemDetailSelect = {
  id: true,
  name: true,
  note: true,
  // Keys the edit form, so it starts afresh after each save.
  updatedAt: true,
  category: { select: { id: true, name: true } },
  company: { select: { id: true, name: true } },
  location: { select: { id: true, name: true } },
  purchases: {
    select: {
      id: true,
      quantity: true,
      unitPrice: true,
      currency: true,
      purchasedOn: true,
      warrantyEnd: true,
      note: true,
      supplier: { select: { name: true } },
    },
    orderBy: [{ purchasedOn: "desc" }, { id: "desc" }],
  },
  disposals: {
    select: {
      id: true,
      quantity: true,
      reason: true,
      disposedOn: true,
      note: true,
      actor: person,
    },
    orderBy: [{ disposedOn: "desc" }, { id: "desc" }],
  },
} satisfies Prisma.ProcurementItemSelect;

type ItemRow = Prisma.ProcurementItemGetPayload<{
  select: typeof itemDetailSelect;
}>;

// How many were bought, disposed of, and are left in use.
export type ItemStock = { bought: number; disposed: number; inUse: number };

// One batch as the purchases table shows it.
export type ItemPurchase = ItemRow["purchases"][number] & {
  // e.g. "120.00 AZN"; null without a price.
  price: string | null;
  // Price times quantity.
  total: string | null;
};

export type ProcurementItemDetail = Omit<ItemRow, "purchases"> & {
  purchases: ItemPurchase[];
  stock: ItemStock;
};

export function sumQuantities(rows: { quantity: number }[]): number {
  return rows.reduce((sum, row) => sum + row.quantity, 0);
}

export function toItemStock(bought: number, disposed: number): ItemStock {
  return { bought, disposed, inUse: bought - disposed };
}

async function findItem(id: number): Promise<ProcurementItemDetail | null> {
  const item = await prisma.procurementItem.findUnique({
    where: { id },
    select: itemDetailSelect,
  });
  if (!item) return null;
  return {
    ...item,
    purchases: item.purchases.map((purchase) => ({
      ...purchase,
      price: formatPrice(purchase.unitPrice, purchase.currency),
      total: formatPrice(
        purchase.unitPrice?.mul(purchase.quantity) ?? null,
        purchase.currency,
      ),
    })),
    stock: toItemStock(
      sumQuantities(item.purchases),
      sumQuantities(item.disposals),
    ),
  };
}

// Wrapped in cache(), so the page and its metadata share one query per request.
const getItemDetail = cache(findItem);

// The item of a /procurement/[id] page; an unknown id is a 404.
export async function getRouteProcurementItem(route: {
  id: string;
}): Promise<ProcurementItemDetail> {
  const id = getPositiveIntParam(route, "id");
  const item = id === undefined ? null : await getItemDetail(id);
  if (!item) notFound();
  return item;
}

// ─── Changes ─────────────────────────────────────────────────────────────────

// What an edit compares, read before and after the save.
export const itemChangeSelect = {
  name: true,
  note: true,
  category: { select: { name: true } },
  company: { select: { name: true } },
  location: { select: { name: true } },
} satisfies Prisma.ProcurementItemSelect;

type ItemChangeFields = Prisma.ProcurementItemGetPayload<{
  select: typeof itemChangeSelect;
}>;

// Names, not ids, so history stays true after a rename.
const changeValues: [string, (item: ItemChangeFields) => string | null][] = [
  ["Name", (item) => item.name],
  ["Category", (item) => item.category.name],
  ["Company", (item) => item.company.name],
  ["Location", (item) => item.location?.name ?? null],
  ["Note", (item) => item.note],
];

// The fields an edit really changed, e.g. "Location: HQ → Warehouse".
export function getItemChanges(
  before: ItemChangeFields,
  after: ItemChangeFields,
): FieldChange[] {
  return changeValues
    .map(([field, read]) => ({ field, from: read(before), to: read(after) }))
    .filter(({ from, to }) => from !== to);
}

// ─── History ─────────────────────────────────────────────────────────────────

type Person = { id: number; displayName: string };

// One line of an item's history, newest first.
export type ItemHistoryEntry = {
  key: string;
  // When it was entered in AMS.
  date: Date;
  actor: Person | null;
  note: string | null;
} & (
  | { kind: "created" }
  | { kind: "updated"; changes: FieldChange[] }
  | {
      kind: "purchase";
      quantity: number;
      // e.g. "1 May 2021"
      purchasedOn: string;
      price: string | null;
      supplier: string | null;
    }
  | {
      kind: "disposal";
      quantity: number;
      disposedOn: string;
      reason: DisposalReason;
    }
);

// Entered at the same moment, the item comes before its first purchase.
const kindOrder: Record<ItemHistoryEntry["kind"], number> = {
  created: 0,
  updated: 1,
  purchase: 2,
  disposal: 3,
};

// Edits, purchases and disposals of an item, newest first.
export async function listItemHistory(
  itemId: number,
): Promise<ItemHistoryEntry[]> {
  const [events, purchases, disposals] = await Promise.all([
    prisma.procurementEvent.findMany({
      where: { itemId },
      select: {
        id: true,
        type: true,
        changes: true,
        note: true,
        createdAt: true,
        actor: person,
      },
    }),
    prisma.procurementPurchase.findMany({
      where: { itemId },
      select: {
        id: true,
        quantity: true,
        unitPrice: true,
        currency: true,
        purchasedOn: true,
        note: true,
        createdAt: true,
        actor: person,
        supplier: { select: { name: true } },
      },
    }),
    prisma.procurementDisposal.findMany({
      where: { itemId },
      select: {
        id: true,
        quantity: true,
        reason: true,
        disposedOn: true,
        note: true,
        createdAt: true,
        actor: person,
      },
    }),
  ]);

  const entries: ItemHistoryEntry[] = [
    ...events.map((event): ItemHistoryEntry => ({
      key: `event-${event.id}`,
      date: event.createdAt,
      actor: event.actor,
      note: event.note,
      ...(event.type === "CREATED"
        ? { kind: "created" as const }
        : {
            kind: "updated" as const,
            changes: parseFieldChanges(event.changes),
          }),
    })),
    ...purchases.map((purchase): ItemHistoryEntry => ({
      key: `purchase-${purchase.id}`,
      kind: "purchase",
      date: purchase.createdAt,
      actor: purchase.actor,
      note: purchase.note,
      quantity: purchase.quantity,
      purchasedOn: formatDate(purchase.purchasedOn),
      price: formatPrice(purchase.unitPrice, purchase.currency),
      supplier: purchase.supplier?.name ?? null,
    })),
    ...disposals.map((disposal): ItemHistoryEntry => ({
      key: `disposal-${disposal.id}`,
      kind: "disposal",
      date: disposal.createdAt,
      actor: disposal.actor,
      note: disposal.note,
      quantity: disposal.quantity,
      disposedOn: formatDate(disposal.disposedOn),
      reason: disposal.reason,
    })),
  ];

  return entries.sort(
    (a, b) =>
      b.date.getTime() - a.date.getTime() ||
      kindOrder[b.kind] - kindOrder[a.kind],
  );
}
