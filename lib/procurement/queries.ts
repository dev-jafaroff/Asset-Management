import type { Prisma } from "@/lib/generated/prisma/client";
import { describeUsage, nameWhere, searchTerms } from "@/lib/lookups/queries";
import { prisma } from "@/lib/prisma";

// The procurement section: furniture, household appliances and office
// supplies, kept apart from IT assets and entered by hand.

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
