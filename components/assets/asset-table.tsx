"use client";

import { useTable } from "@tanstack/react-table";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  assetTableFeatures,
  getAssetColumns,
  getColumnTitleKey,
} from "@/components/assets/asset-columns";
import { AssetTypeIcon } from "@/components/assets/asset-icons";
import { useAssetSelection } from "@/components/assets/asset-selection";
import { BulkActionBar } from "@/components/assets/bulk-action-bar";
import { ProblemDialog } from "@/components/assets/problem-dialog";
import { useAssetColumnVisibility } from "@/components/assets/column-menu";
import { Checkbox } from "@/components/ui/checkbox";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ListTable } from "@/components/shared/list-layout";
import { useRowNavigation } from "@/hooks/use-row-navigation";
import type { BulkActionOptions } from "@/lib/assets/asset-form-options";
import { getAssetPath } from "@/lib/assets/asset-types";
import { getAssetDisplayName } from "@/lib/assets/format";
import type { AssetType } from "@/lib/generated/prisma/enums";
import { cn } from "@/lib/utils";

type AssetTableProps = {
  // Omitted on "All assets": shows the generic column set.
  type?: AssetType;
  // The lists of the bulk action dialogs; only given to people who may edit,
  // and without it rows cannot be selected.
  bulkOptions?: BulkActionOptions;
  // A last column with what is wrong with each device, editable by those who
  // may edit; on the In repair and Broken tabs.
  showProblem?: boolean;
};

// The rows and their selection come from AssetSelectionProvider, which the
// Export button above the list reads too.
export function AssetTable({
  type,
  bulkOptions,
  showProblem = false,
}: AssetTableProps) {
  const t = useTranslations();
  const getRowLinkProps = useRowNavigation();
  const { visibility } = useAssetColumnVisibility(type);
  const { assets, rowSelection, setRowSelection } = useAssetSelection();
  const selectable = bulkOptions !== undefined;
  const table = useTable({
    features: assetTableFeatures,
    columns: getAssetColumns(type),
    data: assets,
    getRowId: (asset) => String(asset.id),
    enableRowSelection: selectable,
    onRowSelectionChange: setRowSelection,
    // Visibility is owned by the column menu; the table only reads it.
    state: { columnVisibility: visibility, rowSelection },
  });

  const selected = table.getSelectedRowModel().rows.map((row) => row.original);

  return (
    <div className="flex min-h-0 flex-col gap-2">
      {selectable && (
        <BulkActionBar
          selected={selected}
          options={bulkOptions}
          onClear={() => table.resetRowSelection()}
        />
      )}

      <ListTable>
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {/* Kept out of the column set, so the column menu and the
                    "first column links to the asset" rule ignore it. */}
              {selectable && (
                <TableHead className="w-10">
                  <Checkbox
                    aria-label={t("Assets.selectAll")}
                    checked={table.getIsAllPageRowsSelected()}
                    indeterminate={table.getIsSomePageRowsSelected()}
                    onCheckedChange={(checked) =>
                      table.toggleAllPageRowsSelected(checked)
                    }
                  />
                </TableHead>
              )}
              {headerGroup.headers.map((header) => {
                const titleKey = getColumnTitleKey(header.column.columnDef);
                return (
                  <TableHead key={header.id}>
                    {!header.isPlaceholder &&
                      (titleKey ? (
                        t(`AssetColumns.${titleKey}`)
                      ) : (
                        <table.FlexRender header={header} />
                      ))}
                  </TableHead>
                );
              })}
              {showProblem && <TableHead>{t("Assets.problem")}</TableHead>}
            </TableRow>
          ))}
        </TableHeader>

        <TableBody>
          {table.getRowModel().rows.map((row) => {
            const href = getAssetPath(row.original.type, row.original.id);
            const isSelected = row.getIsSelected();

            return (
              <TableRow
                key={row.id}
                data-state={isSelected ? "selected" : undefined}
                className="cursor-pointer"
                {...getRowLinkProps(href)}
              >
                {selectable && (
                  <TableCell>
                    <Checkbox
                      aria-label={t("Assets.selectRow", {
                        name: getAssetDisplayName(row.original),
                      })}
                      checked={isSelected}
                      onCheckedChange={(checked) => row.toggleSelected(checked)}
                    />
                  </TableCell>
                )}
                {row.getVisibleCells().map((cell, index) => {
                  const content = <table.FlexRender cell={cell} />;

                  return (
                    <TableCell key={cell.id}>
                      {/* The first column identifies the asset: it carries
                            the type icon and the link to the detail page. */}
                      {index === 0 ? (
                        <Link
                          href={href}
                          className="flex w-fit items-center gap-2 font-medium text-primary hover:underline"
                        >
                          <AssetTypeIcon type={row.original.type} />
                          {content}
                        </Link>
                      ) : (
                        content
                      )}
                    </TableCell>
                  );
                })}
                {showProblem && (
                  <TableCell className="w-80 min-w-64 whitespace-normal">
                    <ProblemCell
                      assetId={row.original.id}
                      assetName={getAssetDisplayName(row.original)}
                      problem={row.original.problem}
                      editable={selectable}
                    />
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </ListTable>
    </div>
  );
}

// The problem, and for those who may edit a button to write it, at the
// cell's right edge so every row's button lines up whatever the text's
// length. Clicks stay here: the dialog sits in the row, and the row opens
// the asset.
function ProblemCell({
  assetId,
  assetName,
  problem,
  editable,
}: {
  assetId: number;
  assetName: string;
  problem: string | null;
  editable: boolean;
}) {
  return (
    <div
      className="flex items-start justify-between gap-2"
      onClick={(event) => event.stopPropagation()}
      onAuxClick={(event) => event.stopPropagation()}
    >
      <span
        className={cn(
          "min-w-0 flex-1 py-1",
          !problem && "text-muted-foreground",
        )}
      >
        {problem ?? "—"}
      </span>
      {editable && (
        <div className="shrink-0">
          <ProblemDialog
            assetId={assetId}
            assetName={assetName}
            problem={problem}
          />
        </div>
      )}
    </div>
  );
}
