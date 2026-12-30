import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { LookupSectionFallback } from "@/components/lookups/lookup-section";
import { ItemTable } from "@/components/procurement/item-table";
import { ExportButton } from "@/components/shared/export-button";
import { ListPage } from "@/components/shared/list-layout";
import { ListSearch } from "@/components/shared/list-search";
import { RequirePermission } from "@/components/shared/require-permission";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/current-user";
import { can } from "@/lib/permissions";
import {
  listProcurementItems,
  NEW_PROCUREMENT_ITEM_PATH,
  PROCUREMENT_EXPORT_PATH,
} from "@/lib/procurement/queries";
import {
  buildHref,
  getParam,
  SEARCH_PARAM,
  type SearchParams,
} from "@/lib/search-params";

export const metadata: Metadata = { title: "Procurement items" };

export default function ProcurementItemsPage({
  searchParams,
}: PageProps<"/[locale]/procurement">) {
  return (
    <ListPage>
      <PageHeader
        title="Items"
        description="Furniture, household appliances and office supplies, one stock per company."
        actions={
          <RequirePermission permission="procurement:edit">
            <Button
              nativeButton={false}
              render={<Link href={NEW_PROCUREMENT_ITEM_PATH} />}
            >
              <Plus aria-hidden />
              New item
            </Button>
          </RequirePermission>
        }
      />
      <Suspense fallback={<LookupSectionFallback />}>
        <ItemList searchParams={searchParams} />
      </Suspense>
    </ListPage>
  );
}

// Reading searchParams makes this render per request, so stock is always fresh.
async function ItemList({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  // Procurement staff and admins; the sidebar hides the link from the rest.
  const user = await getCurrentUser();
  if (!can(user.role, "procurement:edit")) notFound();

  const params = await searchParams;
  const search = getParam(params, SEARCH_PARAM);
  const items = await listProcurementItems(search);

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ListSearch
          label="Search items"
          placeholder="Search by name, category, company or supplier"
          className="max-w-sm"
        />
        <ExportButton
          href={buildHref(PROCUREMENT_EXPORT_PATH, params)}
          disabled={items.length === 0}
        />
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {search ? `No items match “${search}”.` : "No items yet."}
        </p>
      ) : (
        <ItemTable items={items} />
      )}
    </div>
  );
}
