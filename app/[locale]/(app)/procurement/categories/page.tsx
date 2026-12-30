import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import {
  LookupSection,
  LookupSectionFallback,
  nameField,
  RowName,
  RowUsage,
} from "@/components/lookups/lookup-section";
import type { LookupForm } from "@/components/lookups/lookup-table";
import { ListPage } from "@/components/shared/list-layout";
import { getCurrentUser } from "@/lib/current-user";
import { can } from "@/lib/permissions";
import { listProcurementCategories } from "@/lib/procurement/queries";
import { getParam, SEARCH_PARAM, type SearchParams } from "@/lib/search-params";

export const metadata: Metadata = { title: "Procurement categories" };

const LABEL = "Categories";

// Apart from the IT categories of the lookup tables.
const categoryForm: LookupForm = {
  slug: "procurement-categories",
  noun: "category",
  fields: [{ ...nameField, placeholder: "e.g. Furniture" }],
};

export default function ProcurementCategoriesPage({
  searchParams,
}: PageProps<"/[locale]/procurement/categories">) {
  return (
    <ListPage>
      <PageHeader
        title={LABEL}
        description="The kinds of procurement items, e.g. furniture or office supplies."
      />
      <Suspense fallback={<LookupSectionFallback />}>
        <CategoryList searchParams={searchParams} />
      </Suspense>
    </ListPage>
  );
}

async function CategoryList({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  // Procurement staff and admins; the sidebar hides the link from the rest.
  const user = await getCurrentUser();
  if (!can(user.role, "procurement:edit")) notFound();

  const search = getParam(await searchParams, SEARCH_PARAM);
  const categories = await listProcurementCategories(search);

  return (
    <LookupSection
      label={LABEL}
      form={categoryForm}
      search={search}
      columns={[{ label: "Name" }, { label: "Used by" }]}
      rows={categories.map((category) => ({
        id: category.id,
        usage: category.usage,
        values: { name: category.name },
        cells: [
          <RowName key="name">{category.name}</RowName>,
          <RowUsage key="usage" usage={category.usage} />,
        ],
      }))}
    />
  );
}
