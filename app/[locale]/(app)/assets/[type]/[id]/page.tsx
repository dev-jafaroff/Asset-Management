import {
  CloudOff,
  ExternalLink,
  LockKeyhole,
  Pencil,
  Printer,
  TriangleAlert,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense, type ComponentProps, type ReactNode } from "react";
import {
  AssetHistory,
  HistoryFallback,
} from "@/components/assets/asset-history";
import { SourceIcon } from "@/components/assets/asset-icons";
import { AssetLabel } from "@/components/assets/asset-label";
import { AssignmentCard } from "@/components/assets/assignment-card";
import { IntuneCheckInButton } from "@/components/assets/intune-check-in-button";
import { IntuneSyncTitle } from "@/components/assets/intune-sync-title";
import { AssetNotesCard } from "@/components/assets/asset-notes-card";
import { ProblemDialog } from "@/components/assets/problem-dialog";
import { StatusBadge } from "@/components/assets/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { CopyButton } from "@/components/shared/copy-button";
import { DateTime } from "@/components/shared/date-time";
import { DetailList } from "@/components/shared/detail-list";
import { RequirePermission } from "@/components/shared/require-permission";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  buildDetailSections,
  isNotInIntune,
  getRouteAsset,
  type AssetDetail,
  type DetailField,
  type DetailSection,
} from "@/lib/assets/asset-detail";
import {
  ASSETS_PATH,
  getAssetPath,
  getAssetTypeConfig,
  getAssetTypePath,
  getEditAssetPath,
} from "@/lib/assets/asset-types";
import {
  canRequestIntuneCheckIn,
  getAssetDisplayName,
  getAssetDisplayStatus,
  getAssetSubtitle,
} from "@/lib/assets/format";
import { getCurrentUser } from "@/lib/current-user";
import { getLabelPrintPath } from "@/lib/labels/tapes";
import { can } from "@/lib/permissions";

type AssetPageProps = PageProps<"/[locale]/assets/[type]/[id]">;

// Shared by the page and its metadata; cached per request (see getAssetDetail).
async function loadAsset(params: AssetPageProps["params"]) {
  return getRouteAsset(await params, getAssetPath);
}

export async function generateMetadata({
  params,
}: AssetPageProps): Promise<Metadata> {
  const asset = await loadAsset(params);
  return { title: getAssetDisplayName(asset) };
}

// The asset is read per request, so it streams in after the layout.
// Lists use the full width for their columns; a detail page is capped, so
// cards do not stretch into wide empty rows on large screens.
export default function AssetPage({ params }: AssetPageProps) {
  return (
    <div className="max-w-screen-2xl">
      <Suspense fallback={<AssetPageFallback />}>
        <AssetPageContent params={params} />
      </Suspense>
    </div>
  );
}

// Main column with the cards; history on the right on wide screens.
function AssetDetailGrid({
  main,
  aside,
}: {
  main: ReactNode;
  aside: ReactNode;
}) {
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="flex flex-col gap-4">{main}</div>
      <div className="flex flex-col gap-4">{aside}</div>
    </div>
  );
}

// Outline of the page while the asset loads, so nothing jumps when it arrives.
async function AssetPageFallback() {
  const t = await getTranslations("AssetPage");
  return (
    <div aria-busy className="flex flex-col gap-6">
      <div className="space-y-2">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-4 w-72" />
      </div>
      <AssetDetailGrid
        main={
          <>
            <Skeleton className="h-28 rounded-xl" />
            <div className="grid gap-4 lg:grid-cols-2">
              <Skeleton className="h-72 rounded-xl" />
              <Skeleton className="h-72 rounded-xl" />
            </div>
          </>
        }
        aside={<Skeleton className="h-96 rounded-xl" />}
      />
      <span className="sr-only">{t("loading")}</span>
    </div>
  );
}

async function AssetPageContent({ params }: Pick<AssetPageProps, "params">) {
  const asset = await loadAsset(params);
  const [user, t, tDetail, tSync] = await Promise.all([
    getCurrentUser(),
    getTranslations(),
    getTranslations("AssetDetail"),
    getTranslations("Intune.syncState"),
  ]);
  const config = getAssetTypeConfig(asset.type);
  const title = getAssetDisplayName(asset);

  return (
    <>
      <PageHeader
        title={title}
        description={getAssetSubtitle(asset) || undefined}
        breadcrumbs={[
          { label: t("Nav.assets"), href: ASSETS_PATH },
          {
            label: t(`AssetTypes.${asset.type}`),
            href: getAssetTypePath(config.slug),
          },
          { label: title },
        ]}
        badges={
          <>
            {asset.assetTag && (
              <CopyButton
                value={asset.assetTag}
                label={t("AssetPage.assetTag")}
                className="-ml-2"
              />
            )}
            <StatusBadge status={getAssetDisplayStatus(asset)} />
            <NotInIntuneBadge asset={asset} />
          </>
        }
        actions={
          <RequirePermission permission="asset:edit">
            {asset.assetTag && (
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link href={getLabelPrintPath([asset.id])} />}
              >
                <Printer aria-hidden />
                {t("AssetPage.printLabel")}
              </Button>
            )}
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href={getEditAssetPath(asset.type, asset.id)} />}
            >
              <Pencil aria-hidden />
              {t("Common.edit")}
            </Button>
          </RequirePermission>
        }
      />

      <AssetDetailGrid
        main={
          <>
            {asset.problem && (
              <ProblemCard
                assetId={asset.id}
                assetName={title}
                problem={asset.problem}
                canEdit={can(user.role, "asset:edit")}
              />
            )}
            <AssignmentCard asset={asset} />
            <div className="grid items-start gap-4 lg:grid-cols-2">
              {buildDetailSections(asset, tDetail, tSync).map((section) => (
                <DetailCard
                  key={section.title}
                  assetId={asset.id}
                  section={section}
                  footer={
                    section.source === "INTUNE" && (
                      <IntuneCardFooter asset={asset} />
                    )
                  }
                />
              ))}
            </div>
            <AssetNotesCard
              assetId={asset.id}
              notes={asset.notes}
              canEdit={can(user.role, "asset:edit")}
            />
          </>
        }
        aside={
          <>
            {asset.assetTag && <LabelCard assetTag={asset.assetTag} />}
            {/* A long history must not hold back the cards above. */}
            <Suspense fallback={<HistoryFallback />}>
              <AssetHistory assetId={asset.id} />
            </Suspense>
          </>
        }
      />
    </>
  );
}

// ─── Label ───────────────────────────────────────────────────────────────────

// The asset's label as it is printed.
// What is wrong with a device out of use (In repair, Broken), as the repair
// act prints it. Gone once it is back in use.
async function ProblemCard({
  assetId,
  assetName,
  problem,
  canEdit,
}: {
  assetId: number;
  assetName: string;
  problem: string;
  canEdit: boolean;
}) {
  const t = await getTranslations("AssetPage");
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("problem")}</CardTitle>
        {canEdit && (
          <CardAction>
            <ProblemDialog
              assetId={assetId}
              assetName={assetName}
              problem={problem}
            />
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="text-sm whitespace-pre-wrap">
        {problem}
      </CardContent>
    </Card>
  );
}

async function LabelCard({ assetTag }: { assetTag: string }) {
  const t = await getTranslations("AssetPage");
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("label")}</CardTitle>
      </CardHeader>
      <CardContent className="flex justify-center">
        <AssetLabel assetTag={assetTag} />
      </CardContent>
    </Card>
  );
}

// ─── Details ─────────────────────────────────────────────────────────────────

// Links to another system (e.g. Intune) open in a new tab, so this page stays open.
function ExternalAnchor(props: ComponentProps<"a">) {
  return <a target="_blank" rel="noopener noreferrer" {...props} />;
}

// A PC the sync has not linked to an Intune device yet. Once linked, the
// Intune card shows (and syncs) it instead.
async function NotInIntuneBadge({ asset }: { asset: AssetDetail }) {
  if (!isNotInIntune(asset)) return null;
  const t = await getTranslations("AssetPage");
  return (
    <Badge
      variant="outline"
      title={t("notInIntuneHint")}
      className="text-muted-foreground"
    >
      <CloudOff aria-hidden />
      {t("notInIntune")}
    </Badge>
  );
}

// A card's icon and title. A synced section (Intune) lets editors click it
// to sync the record now.
function DetailCardHeading({
  assetId,
  section,
}: {
  assetId: number;
  section: DetailSection;
}) {
  const heading = (
    <>
      {section.source && (
        <SourceIcon
          source={section.source}
          syncState={section.syncStatus?.state}
          className="size-4 text-primary"
        />
      )}
      {section.title}
    </>
  );
  if (!section.syncStatus) return heading;

  return (
    <RequirePermission permission="asset:edit" fallback={heading}>
      <IntuneSyncTitle assetId={assetId} syncStatus={section.syncStatus} />
    </RequirePermission>
  );
}

// Dates as relative time, links (mailto:, tel:) and a copy button where set.
// Empty values stay null, so the list shows its dash.
function renderFieldValue(field: DetailField): ReactNode {
  const { value, href, copyable } = field;
  if (value === null || value === "") return null;
  if (value instanceof Date) return <DateTime date={value} />;

  const text = String(value);
  const content = href ? (
    <a href={href} className="text-primary hover:underline">
      {text}
    </a>
  ) : (
    text
  );
  if (!copyable) return content;

  return (
    <span className="inline-flex items-center gap-1">
      {content}
      <CopyButton
        value={text}
        label={field.label.toLowerCase()}
        className="-my-1"
      />
    </span>
  );
}

// What the last sync found wrong with the asset, e.g. its serial differs
// from the Intune device named after its tag.
async function SectionProblem({ problem }: { problem: string }) {
  const t = await getTranslations("AssetPage");
  return (
    <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-sm">
      <TriangleAlert
        aria-hidden
        className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
      />
      <span>
        <span className="sr-only">{t("syncProblem")} </span>
        {problem}
      </span>
    </p>
  );
}

// Under the Intune card's fields: editors can ask the device to check in.
function IntuneCardFooter({ asset }: { asset: AssetDetail }) {
  if (!canRequestIntuneCheckIn(asset)) return null;
  return (
    <RequirePermission permission="asset:edit">
      <IntuneCheckInButton assetId={asset.id} />
    </RequirePermission>
  );
}

async function DetailCard({
  assetId,
  section,
  footer,
}: {
  assetId: number;
  section: DetailSection;
  // Actions under the fields.
  footer?: ReactNode;
}) {
  const t = await getTranslations("AssetPage");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <DetailCardHeading assetId={assetId} section={section} />
          {section.readOnly && (
            <span className="flex items-center gap-1 text-xs font-normal text-muted-foreground">
              <LockKeyhole aria-hidden className="size-3" />
              {t("readOnly")}
            </span>
          )}
        </CardTitle>
        {section.link && (
          <CardAction>
            <ExternalAnchor
              href={section.link.href}
              className="flex items-center gap-1 text-xs text-primary hover:underline"
            >
              {section.link.label}
              <ExternalLink aria-hidden className="size-3" />
            </ExternalAnchor>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {section.problem && <SectionProblem problem={section.problem} />}
        {section.fields.length > 0 && (
          <DetailList
            items={section.fields.map((field) => ({
              label: field.label,
              value: renderFieldValue(field),
              mono: field.mono,
            }))}
          />
        )}
        {footer}
      </CardContent>
    </Card>
  );
}
