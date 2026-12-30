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
import { listSuppliers } from "@/lib/procurement/queries";
import { LOOKUP_NOTE_MAX_LENGTH } from "@/lib/schemas/lookup";
import { getParam, SEARCH_PARAM, type SearchParams } from "@/lib/search-params";

export const metadata: Metadata = { title: "Suppliers" };

const LABEL = "Suppliers";

// The dialog of a supplier; only the name is required.
const supplierForm: LookupForm = {
  slug: "suppliers",
  noun: "supplier",
  fields: [
    { ...nameField, placeholder: "e.g. Office Furniture LLC" },
    {
      name: "contactName",
      label: "Contact person",
      kind: "text",
      optional: true,
    },
    {
      name: "phone",
      label: "Phone",
      kind: "text",
      inputType: "tel",
      placeholder: "e.g. +994 50 123 45 67",
      optional: true,
    },
    {
      name: "email",
      label: "Email",
      kind: "text",
      inputType: "email",
      placeholder: "e.g. sales@example.com",
      optional: true,
    },
    {
      name: "taxId",
      label: "VÖEN",
      kind: "text",
      maxLength: 10,
      placeholder: "10 digits",
      optional: true,
    },
    {
      name: "note",
      label: "Note",
      kind: "text",
      multiline: true,
      maxLength: LOOKUP_NOTE_MAX_LENGTH,
      optional: true,
    },
  ],
};

export default function SuppliersPage({
  searchParams,
}: PageProps<"/[locale]/procurement/suppliers">) {
  return (
    <ListPage>
      <PageHeader
        title={LABEL}
        description="Who procurement buys from, for the purchases of each item."
      />
      <Suspense fallback={<LookupSectionFallback />}>
        <SupplierList searchParams={searchParams} />
      </Suspense>
    </ListPage>
  );
}

async function SupplierList({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  // Procurement staff and admins; the sidebar hides the link from the rest.
  const user = await getCurrentUser();
  if (!can(user.role, "procurement:edit")) notFound();

  const search = getParam(await searchParams, SEARCH_PARAM);
  const suppliers = await listSuppliers(search);

  return (
    <LookupSection
      label={LABEL}
      form={supplierForm}
      search={search}
      columns={[
        { label: "Name" },
        { label: "Contact person" },
        { label: "Phone" },
        { label: "Email" },
        { label: "VÖEN", className: "tabular-nums" },
        { label: "Used by" },
      ]}
      rows={suppliers.map((supplier) => ({
        id: supplier.id,
        usage: supplier.usage,
        values: {
          name: supplier.name,
          contactName: supplier.contactName ?? "",
          phone: supplier.phone ?? "",
          email: supplier.email ?? "",
          taxId: supplier.taxId ?? "",
          note: supplier.note ?? "",
        },
        cells: [
          <RowName key="name">{supplier.name}</RowName>,
          supplier.contactName ?? "—",
          supplier.phone ? (
            <a
              key="phone"
              href={`tel:${supplier.phone.replace(/\s/g, "")}`}
              className="hover:underline"
            >
              {supplier.phone}
            </a>
          ) : (
            "—"
          ),
          supplier.email ? (
            <a
              key="email"
              href={`mailto:${supplier.email}`}
              className="text-primary hover:underline"
            >
              {supplier.email}
            </a>
          ) : (
            "—"
          ),
          supplier.taxId ?? "—",
          <RowUsage key="usage" usage={supplier.usage} />,
        ],
      }))}
    />
  );
}
