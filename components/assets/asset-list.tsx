import { AssetFilters } from "@/components/assets/asset-filters";
import {
  AssetExportButton,
  AssetSelectionProvider,
} from "@/components/assets/asset-selection";
import { AssetTable } from "@/components/assets/asset-table";
import { ColumnMenu } from "@/components/assets/column-menu";
import { StatusTabs } from "@/components/assets/status-tabs";
import { getTranslations } from "next-intl/server";
import { ListSearch } from "@/components/shared/list-search";
import { Skeleton } from "@/components/ui/skeleton";
import { getPermittedBulkActionOptions } from "@/lib/assets/asset-form-options";
import { keepsProblem } from "@/lib/assets/format";
import {
  ASSET_EXPORT_PATH,
  ASSET_EXPORT_TYPE_PARAM,
  assignTargets,
  getAssetTypeConfig,
} from "@/lib/assets/asset-types";
import {
  listAssets,
  listStatusTabsWithCounts,
  parseAssetListParams,
} from "@/lib/assets/queries";
import {
  findStatusTab,
  STATUS_PARAM,
  toStatusParam,
} from "@/lib/assets/status-filters";
import type { AssetType } from "@/lib/generated/prisma/enums";
import { buildHref, type SearchParams } from "@/lib/search-params";

type AssetListProps = {
  // Omitted on "All assets".
  type?: AssetType;
  basePath: string;
  searchParams: Promise<SearchParams>;
};

type Translate = Awaited<ReturnType<typeof getTranslations<"Assets">>>;

// Says what narrowed the list, so a forgotten filter is easy to spot.
function getEmptyMessage(
  t: Translate,
  search: string | undefined,
  hasFilters: boolean,
) {
  if (hasFilters) {
    return search ? t("emptyFilteredSearch", { search }) : t("emptyFiltered");
  }
  return search ? t("emptySearch", { search }) : t("emptyStatus");
}

// The lists of the bulk action dialogs, for people who may use them. A type
// list needs the holders of its type only; "All assets" those of every type.
function loadBulkOptions(type: AssetType | undefined) {
  return getPermittedBulkActionOptions(
    type ? [getAssetTypeConfig(type).assignTo] : assignTargets,
  );
}

// Reading searchParams makes this render per request, so the list is always fresh.
export async function AssetList({
  type,
  basePath,
  searchParams,
}: AssetListProps) {
  const params = await searchParams;
  const { search, filters, statusSlug } = parseAssetListParams(params);

  // Tab counts follow the search and filters, so they show where the matches are.
  const tabs = await listStatusTabsWithCounts({ type, search, filters });
  const activeTab = findStatusTab(tabs, statusSlug);

  const [assets, bulkOptions, t] = await Promise.all([
    listAssets({ type, search, filters, status: activeTab.where }),
    loadBulkOptions(type),
    getTranslations("Assets"),
  ]);

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <ListSearch
          label={t("searchLabel")}
          placeholder={t("searchPlaceholder")}
          className="max-w-sm"
        />
        <AssetFilters
          type={type}
          values={filters}
          basePath={basePath}
          params={params}
        />
      </div>

      <AssetSelectionProvider assets={assets}>
        <StatusTabs
          activeSlug={activeTab.slug}
          actions={
            <div className="flex gap-2">
              <AssetExportButton
                href={buildHref(ASSET_EXPORT_PATH, params, {
                  [ASSET_EXPORT_TYPE_PARAM]:
                    type && getAssetTypeConfig(type).slug,
                })}
                disabled={assets.length === 0}
              />
              <ColumnMenu type={type} />
            </div>
          }
          tabs={tabs.map((tab) => ({
            slug: tab.slug,
            label: tab.label,
            color: tab.color,
            count: tab.count,
            href: buildHref(basePath, params, {
              [STATUS_PARAM]: toStatusParam(tab.slug),
            }),
          }))}
        />

        {assets.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {getEmptyMessage(t, search, Object.keys(filters).length > 0)}
          </p>
        ) : (
          <AssetTable
            type={type}
            bulkOptions={bulkOptions}
            // Tabs of devices out of use (In repair, Broken) say what is wrong.
            showProblem={
              activeTab.statusType !== null &&
              keepsProblem(activeTab.statusType)
            }
          />
        )}
      </AssetSelectionProvider>
    </div>
  );
}

const FALLBACK_ROWS = 8;

// Outline of the toolbar, tabs and table while the list loads.
export async function AssetListFallback() {
  const t = await getTranslations("Assets");
  return (
    <div aria-busy className="flex flex-col gap-4">
      <Skeleton className="h-8 w-full max-w-sm" />
      <Skeleton className="h-9 w-full max-w-2xl" />
      <div className="flex flex-col gap-3 rounded-lg border bg-card p-4">
        {Array.from({ length: FALLBACK_ROWS }, (_, index) => (
          <Skeleton key={index} className="h-5" />
        ))}
      </div>
      <span className="sr-only">{t("loading")}</span>
    </div>
  );
}
