import type { NextRequest } from "next/server";
import { exportXlsx, type ExportColumn } from "@/lib/export/xlsx";
import {
  listProcurementItems,
  type ProcurementItemListItem,
} from "@/lib/procurement/queries";
import { getParam, SEARCH_PARAM } from "@/lib/search-params";

const itemColumns: ExportColumn<ProcurementItemListItem>[] = [
  { header: "Name", value: (item) => item.name },
  { header: "Category", value: (item) => item.category },
  { header: "Company", value: (item) => item.company },
  { header: "Location", value: (item) => item.location },
  { header: "Quantity", value: (item) => item.quantity },
  { header: "Last price", value: (item) => item.unitPrice, format: "money" },
  { header: "Currency", value: (item) => item.currency },
  {
    header: "Last purchased",
    value: (item) => item.purchasedOn,
    format: "date",
  },
  { header: "Supplier", value: (item) => item.supplier },
  {
    header: "Warranty until",
    value: (item) => item.warrantyEnd,
    format: "date",
  },
  { header: "Last disposed", value: (item) => item.disposedOn, format: "date" },
];

// The procurement item list as it is shown: with its search. Only for
// procurement staff and admins, like the list itself.
export async function GET(request: NextRequest) {
  const search = getParam(
    Object.fromEntries(request.nextUrl.searchParams),
    SEARCH_PARAM,
  );

  return exportXlsx(
    {
      name: "procurement-items",
      sheet: "Procurement items",
      permission: "procurement:edit",
    },
    async () => ({
      columns: itemColumns,
      rows: await listProcurementItems(search),
    }),
  );
}
