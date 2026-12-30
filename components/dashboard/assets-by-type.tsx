import Link from "next/link";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { AssetTypeIcon } from "@/components/assets/asset-icons";
import {
  getColorEdgeClassName,
  StatusDot,
} from "@/components/assets/status-badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  assetTypeConfigs,
  getAssetTypeConfig,
  getAssetTypePath,
} from "@/lib/assets/asset-types";
import { STATUS_PARAM } from "@/lib/assets/status-filters";
import {
  listTypeBreakdowns,
  type TypeBreakdown,
  type TypeStatusCount,
} from "@/lib/dashboard/queries";
import { buildHref } from "@/lib/search-params";
import { cn } from "@/lib/utils";

async function AssetsByTypeCard({ children }: { children: ReactNode }) {
  const t = await getTranslations("Dashboard.byType");
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

// The type's list opened on one status tab, e.g. "/assets/pcs?status=in-storage".
function getStatusHref(typeSlug: string, status: TypeStatusCount): string {
  return buildHref(
    getAssetTypePath(typeSlug),
    {},
    { [STATUS_PARAM]: status.slug },
  );
}

// Each type with a bar split by status (as wide as the type's own total, so
// every type reads on its own) and the counts under it. A part of the bar or
// a count opens the type's list on that status.
export async function AssetsByType() {
  // Live counts: rendered per request, never prerendered.
  await connection();
  const breakdowns = await listTypeBreakdowns();

  return (
    <AssetsByTypeCard>
      <ul className="flex flex-col gap-4">
        {breakdowns.map((breakdown) => (
          <TypeRow key={breakdown.type} breakdown={breakdown} />
        ))}
      </ul>
    </AssetsByTypeCard>
  );
}

async function TypeRow({ breakdown }: { breakdown: TypeBreakdown }) {
  const config = getAssetTypeConfig(breakdown.type);
  const t = await getTranslations();

  return (
    <li className="flex items-start gap-3">
      <AssetTypeIcon type={breakdown.type} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <Link
            href={getAssetTypePath(config.slug)}
            className="text-sm font-medium hover:text-primary hover:underline"
          >
            {t(`AssetTypes.${breakdown.type}`)}
          </Link>
          <span className="text-sm font-semibold tabular-nums">
            {breakdown.total}
          </span>
        </div>

        {breakdown.total === 0 ? (
          <>
            <span aria-hidden className="h-2 rounded-full bg-muted" />
            <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
              {breakdown.archived.length === 0
                ? t("Dashboard.byType.noneYet")
                : t("Dashboard.byType.noneInUse")}
              <ArchivedCounts
                typeSlug={config.slug}
                archived={breakdown.archived}
              />
            </span>
          </>
        ) : (
          <>
            <span
              aria-hidden
              className="flex h-2 gap-0.5 overflow-hidden rounded-full"
            >
              {breakdown.statuses.map((status) => (
                <Link
                  key={status.slug}
                  href={getStatusHref(config.slug, status)}
                  tabIndex={-1}
                  title={`${status.count} ${status.label}`}
                  className={cn(
                    "min-w-1 transition-opacity hover:opacity-75",
                    getColorEdgeClassName(status.color),
                  )}
                  style={{
                    flex: `${status.count} 1 0`,
                    backgroundColor: status.color,
                  }}
                />
              ))}
            </span>
            <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
              {breakdown.statuses.map((status) => (
                <Link
                  key={status.slug}
                  href={getStatusHref(config.slug, status)}
                  className="inline-flex items-center gap-1.5 hover:text-foreground"
                >
                  <StatusDot color={status.color} />
                  <span className="font-medium text-foreground tabular-nums">
                    {status.count}
                  </span>
                  {status.label}
                </Link>
              ))}
              <ArchivedCounts
                typeSlug={config.slug}
                archived={breakdown.archived}
              />
            </span>
          </>
        )}
      </div>
    </li>
  );
}

// After the counts in use, muted: archived assets are out of the bar and
// the total, but each still opens its tab.
function ArchivedCounts({
  typeSlug,
  archived,
}: {
  typeSlug: string;
  archived: TypeStatusCount[];
}) {
  return archived.map((status) => (
    <Link
      key={status.slug}
      href={getStatusHref(typeSlug, status)}
      className="inline-flex items-center gap-1.5 opacity-70 hover:text-foreground hover:opacity-100"
    >
      <StatusDot color={status.color} />
      <span className="tabular-nums">{status.count}</span>
      {status.label}
    </Link>
  ));
}

export function AssetsByTypeFallback() {
  return (
    <AssetsByTypeCard>
      <div aria-busy className="flex flex-col gap-4">
        {assetTypeConfigs.map((config) => (
          <Skeleton key={config.type} className="h-12" />
        ))}
      </div>
    </AssetsByTypeCard>
  );
}
