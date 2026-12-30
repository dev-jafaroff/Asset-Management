import type { ReactNode } from "react";
import { saveLookup } from "@/app/[locale]/(app)/admin/lookups/actions";
import { LookupDialog } from "@/components/lookups/lookup-dialog";
import {
  LookupTable,
  type LookupColumn,
  type LookupForm,
  type LookupRow,
} from "@/components/lookups/lookup-table";
import { ListSearch } from "@/components/shared/list-search";
import { Skeleton } from "@/components/ui/skeleton";
import type { LookupUsage } from "@/lib/lookups/queries";
import type { LookupField } from "@/lib/schemas/lookup";
import { cn } from "@/lib/utils";

// One lookup table with its search and "New …" button above it. The lookup
// tables page shows one at a time; the procurement pages one each.
export function LookupSection({
  label,
  form,
  columns,
  rows,
  search,
}: {
  // The table's name, e.g. "Suppliers".
  label: string;
  form: LookupForm;
  columns: LookupColumn[];
  rows: LookupRow[];
  search?: string;
}) {
  const tableName = label.toLowerCase();

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ListSearch
          label={`Search ${tableName}`}
          placeholder={`Search ${tableName}…`}
          className="max-w-xs"
        />
        <LookupDialog
          noun={form.noun}
          fields={form.fields}
          onSave={saveLookup.bind(null, form.slug, null)}
        />
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {search
            ? `No ${tableName} match “${search}”.`
            : `No ${tableName} yet.`}
        </p>
      ) : (
        <LookupTable columns={columns} rows={rows} form={form} />
      )}
    </div>
  );
}

// Shown while a section loads: the search, then a few rows.
export function LookupSectionFallback() {
  return (
    <div aria-busy className="flex flex-1 flex-col gap-4">
      <Skeleton className="h-8 w-full max-w-xs" />
      <div className="flex flex-col gap-3 rounded-lg border bg-card p-4">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-5" />
        ))}
      </div>
    </div>
  );
}

// The name field every lookup dialog starts with.
export const nameField = {
  name: "name",
  label: "Name",
  kind: "text",
} as const satisfies LookupField;

// The name of a row, as the first thing to read in it.
export function RowName({ children }: { children: ReactNode }) {
  return <span className="font-semibold">{children}</span>;
}

// Where a row is used, e.g. "12 items"; dimmed when nothing uses it.
export function RowUsage({ usage }: { usage: LookupUsage }) {
  return (
    <span className={cn(!usage.inUse && "text-muted-foreground")}>
      {usage.label}
    </span>
  );
}
