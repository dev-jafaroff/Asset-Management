import type { FormOption } from "@/lib/assets/asset-form-options";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { Currency } from "@/lib/generated/prisma/enums";
import { describeUsage, nameWhere, searchTerms } from "@/lib/lookups/queries";
import { prisma } from "@/lib/prisma";

// The procurement section: furniture, household appliances and office
// supplies, kept apart from IT assets and entered by hand.

export const PROCUREMENT_PATH = "/procurement";
export const NEW_PROCUREMENT_ITEM_PATH = `${PROCUREMENT_PATH}/new`;
export const PROCUREMENT_EXPORT_PATH = `${PROCUREMENT_PATH}/export`;

export function getProcurementItemPath(id: number): string {
  return `${PROCUREMENT_PATH}/${id}`;
}

export function getEditProcurementItemPath(id: number): string {
  return `${getProcurementItemPath(id)}/edit`;
}

// ─── Items ───────────────────────────────────────────────────────────────────

const priceFormat = new Intl.NumberFormat("en-GB", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// A unit price with its currency, e.g. "120.00 AZN".
export function formatPrice(
  price: Prisma.Decimal | number | null,
  currency: Currency | null,
): string | null {
  if (price === null || currency === null) return null;
  return `${priceFormat.format(Number(price))} ${currency}`;
}

// Every word must be in the item's name, its category, company or location,
// or in the name of a supplier it was bought from.
function itemWhere(search?: string): Prisma.ProcurementItemWhereInput {
  return {
    AND: searchTerms(search).map((term) => ({
      OR: [
        { name: term },
        { category: { name: term } },
        { company: { name: term } },
        { location: { name: term } },
        { purchases: { some: { supplier: { name: term } } } },
      ],
    })),
  };
}

// One row of the item list. Prices and dates stay numbers and dates, so the
// export can sort and sum them; the table formats them.
export type ProcurementItemListItem = {
  id: number;
  name: string;
  category: string;
  company: string;
  location: string | null;
  // Bought minus disposed of.
  quantity: number;
  // Of the latest purchase.
  unitPrice: number | null;
  currency: Currency | null;
  purchasedOn: Date | null;
  supplier: string | null;
  // The warranty that runs longest.
  warrantyEnd: Date | null;
  disposedOn: Date | null;
};

export async function listProcurementItems(
  search?: string,
): Promise<ProcurementItemListItem[]> {
  const items = await prisma.procurementItem.findMany({
    where: itemWhere(search),
    select: {
      id: true,
      name: true,
      category: { select: { name: true } },
      company: { select: { name: true } },
      location: { select: { name: true } },
      purchases: {
        select: {
          unitPrice: true,
          currency: true,
          purchasedOn: true,
          supplier: { select: { name: true } },
        },
        orderBy: [{ purchasedOn: "desc" }, { id: "desc" }],
        take: 1,
      },
    },
    orderBy: [{ name: "asc" }, { company: { name: "asc" } }],
  });

  // Sums and latest dates of all items at once, not one query per item.
  const itemId = { in: items.map((item) => item.id) };
  const [purchases, disposals] = await Promise.all([
    prisma.procurementPurchase.groupBy({
      by: ["itemId"],
      where: { itemId },
      _sum: { quantity: true },
      _max: { warrantyEnd: true },
    }),
    prisma.procurementDisposal.groupBy({
      by: ["itemId"],
      where: { itemId },
      _sum: { quantity: true },
      _max: { disposedOn: true },
    }),
  ]);
  const bought = new Map(purchases.map((row) => [row.itemId, row]));
  const disposed = new Map(disposals.map((row) => [row.itemId, row]));

  return items.map((item) => {
    const [latest] = item.purchases;
    return {
      id: item.id,
      name: item.name,
      category: item.category.name,
      company: item.company.name,
      location: item.location?.name ?? null,
      quantity:
        (bought.get(item.id)?._sum.quantity ?? 0) -
        (disposed.get(item.id)?._sum.quantity ?? 0),
      unitPrice: latest?.unitPrice == null ? null : Number(latest.unitPrice),
      currency: latest?.currency ?? null,
      purchasedOn: latest?.purchasedOn ?? null,
      supplier: latest?.supplier?.name ?? null,
      warrantyEnd: bought.get(item.id)?._max.warrantyEnd ?? null,
      disposedOn: disposed.get(item.id)?._max.disposedOn ?? null,
    };
  });
}

// ─── Form options ────────────────────────────────────────────────────────────

type NamedRow = { id: number; name: string };

function toOptions(rows: NamedRow[]): FormOption[] {
  return rows.map((row) => ({ value: row.id, label: row.name }));
}

const byName = {
  select: { id: true, name: true },
  orderBy: { name: "asc" },
} as const;

export type ProcurementItemFormOptions = {
  categories: FormOption[];
  companies: FormOption[];
  locations: FormOption[];
  suppliers: FormOption[];
};

export async function getProcurementItemFormOptions(): Promise<ProcurementItemFormOptions> {
  const [categories, companies, locations, suppliers] = await Promise.all([
    prisma.procurementCategory.findMany(byName),
    prisma.company.findMany(byName),
    prisma.location.findMany(byName),
    prisma.supplier.findMany(byName),
  ]);
  return {
    categories: toOptions(categories),
    companies: toOptions(companies),
    locations: toOptions(locations),
    suppliers: toOptions(suppliers),
  };
}

// ─── Suppliers and categories ────────────────────────────────────────────────

// Suppliers match on any of their details, so a phone number or a VÖEN
// finds one too.
function supplierWhere(search?: string): Prisma.SupplierWhereInput {
  return {
    AND: searchTerms(search).map((term) => ({
      OR: [
        { name: term },
        { contactName: term },
        { phone: term },
        { email: term },
        { taxId: term },
      ],
    })),
  };
}

export async function listSuppliers(search?: string) {
  const suppliers = await prisma.supplier.findMany({
    where: supplierWhere(search),
    select: {
      id: true,
      name: true,
      contactName: true,
      phone: true,
      email: true,
      taxId: true,
      note: true,
      _count: { select: { purchases: true } },
    },
    orderBy: { name: "asc" },
  });
  return suppliers.map(({ _count, ...supplier }) => ({
    ...supplier,
    usage: describeUsage([_count.purchases, "purchase"]),
  }));
}

export async function listProcurementCategories(search?: string) {
  const categories = await prisma.procurementCategory.findMany({
    where: nameWhere(search),
    select: { id: true, name: true, _count: { select: { items: true } } },
    orderBy: { name: "asc" },
  });
  return categories.map(({ _count, ...category }) => ({
    ...category,
    usage: describeUsage([_count.items, "item"]),
  }));
}
