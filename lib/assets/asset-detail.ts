import { notFound, redirect } from "next/navigation";
import type { getTranslations } from "next-intl/server";
import { cache } from "react";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { AssetSource, AssetType } from "@/lib/generated/prisma/enums";
import {
  getAssetTypeBySlug,
  getAssetTypeConfig,
} from "@/lib/assets/asset-types";
import { assetListSelect } from "@/lib/assets/queries";
import {
  formatModelName,
  isIntuneHolderMismatch,
  getWarrantyDaysLeft,
  isIntuneManaged,
  joinOsName,
} from "@/lib/assets/format";
import { prisma } from "@/lib/prisma";
import { getPositiveIntParam } from "@/lib/search-params";
import { daysBetween, formatDate, getAge } from "@/lib/utils";

// Everything the list shows, plus the fields only the detail page needs.
const assetDetailSelect = {
  ...assetListSelect,
  purchaseCost: true,
  purchaseDate: true,
  warrantyEnd: true,
  source: true,
  lastIntuneSync: true,
  missingInIntune: true,
  intuneId: true,
  intuneTenantId: true,
  intunePrimaryUser: true,
  intuneSyncProblem: true,
  assignedTo: {
    select: {
      id: true,
      displayName: true,
      email: true,
      department: true,
      jobTitle: true,
    },
  },
  // Latest checkout only: when the current holder got the asset.
  events: {
    where: { type: "CHECKOUT" },
    orderBy: { createdAt: "desc" },
    take: 1,
    select: { createdAt: true },
  },
} satisfies Prisma.AssetSelect;

export type AssetDetail = Prisma.AssetGetPayload<{
  select: typeof assetDetailSelect;
}>;

// Wrapped in cache(), so the page and its metadata share one query per request.
export const getAssetDetail = cache(
  async (id: number): Promise<AssetDetail | null> =>
    prisma.asset.findUnique({ where: { id }, select: assetDetailSelect }),
);

// The asset of an /assets/[type]/[id] page (detail or edit). An unknown id
// is a 404; an old or hand-typed link with the wrong type (e.g.
// /assets/monitors/7 for a PC) goes to `pathFor` the asset's real type.
export async function getRouteAsset(
  route: { type: string; id: string },
  pathFor: (type: AssetType, id: number) => string,
): Promise<AssetDetail> {
  const id = getPositiveIntParam(route, "id");
  const asset = id === undefined ? null : await getAssetDetail(id);
  if (!asset) notFound();
  if (getAssetTypeBySlug(route.type)?.type !== asset.type) {
    redirect(pathFor(asset.type, asset.id));
  }
  return asset;
}

// Enough of an asset to link to it.
export type AssetRef = { id: number; type: AssetType };

// A migrated asset, by its Snipe-IT id (old QR labels); null when no asset
// came with that id.
export async function findLegacyAsset(
  snipeId: number,
): Promise<AssetRef | null> {
  return prisma.asset.findUnique({
    where: { legacySnipeId: snipeId },
    select: { id: true, type: true },
  });
}

// A labeled asset, by its tag (new QR labels); any case, as a hand-typed
// link may differ. Null when no asset has that tag.
export async function findTaggedAsset(
  assetTag: string,
): Promise<AssetRef | null> {
  return prisma.asset.findFirst({
    where: { assetTag: { equals: assetTag.trim(), mode: "insensitive" } },
    select: { id: true, type: true },
  });
}

// Everyone an asset was checked out to or back from, once each: Intune keeps
// the last of them as its primary user until someone else signs in. Not only
// the latest checkin, as one from the Snipe-IT history may name nobody.
export const pastHoldersSelect = {
  where: { type: { in: ["CHECKOUT", "CHECKIN"] }, targetUserId: { not: null } },
  distinct: ["targetUserId"],
  select: { targetUser: { select: { email: true } } },
} satisfies Prisma.Asset$eventsArgs;

export function getPastHolderEmails(
  events: { targetUser: { email: string } | null }[],
): string[] {
  return events.flatMap((event) => event.targetUser?.email ?? []);
}

// Intune's primary user, when they should perhaps hold the asset instead
// (isIntuneHolderMismatch): our user with that email if they are an active
// employee, else only the email.
export type IntuneHolderSuggestion = {
  email: string;
  user: { id: number; displayName: string } | null;
  // Someone else holds it; otherwise nobody does.
  isHeldByOther: boolean;
};

// Cached per request: the Assignment card and its actions both ask.
export const getIntuneHolderSuggestion = cache(
  async (asset: AssetDetail): Promise<IntuneHolderSuggestion | null> => {
    if (!asset.intunePrimaryUser) return null;
    const [user, pastHolders] = await Promise.all([
      prisma.user.findFirst({
        where: { email: asset.intunePrimaryUser, isActive: true },
        select: { id: true, displayName: true },
      }),
      // Only asked about while nobody holds it.
      asset.assignedTo
        ? []
        : prisma.assetEvent.findMany({
            ...pastHoldersSelect,
            where: { ...pastHoldersSelect.where, assetId: asset.id },
          }),
    ]);
    const context = {
      isActiveEmployee: user !== null,
      pastHolders: getPastHolderEmails(pastHolders),
    };
    if (!isIntuneHolderMismatch(asset, context)) return null;
    return {
      email: asset.intunePrimaryUser,
      user,
      isHeldByOther: asset.assignedTo !== null,
    };
  },
);

export function getCheckedOutAt(asset: AssetDetail): Date | null {
  return asset.events[0]?.createdAt ?? null;
}

const INTUNE_DEVICE_URL =
  "https://intune.microsoft.com/#view/Microsoft_Intune_Devices/DeviceSettingsMenuBlade/~/overview/mdmDeviceId/";

// The device's page in the Intune admin center, e.g. to check compliance.
export function getIntuneDeviceUrl(asset: AssetDetail): string | null {
  return asset.intuneId
    ? `${INTUNE_DEVICE_URL}${encodeURIComponent(asset.intuneId)}`
    : null;
}

// ─── Intune sync status ──────────────────────────────────────────────────────

// A device that has not checked in with Intune for longer than this needs a
// look (e.g. switched off, at the service). It is the device's own check-in,
// not our sync: syncing again does not change it.
const INTUNE_STALE_AFTER_DAYS = 7;

export type IntuneSyncState = "synced" | "stale" | "missing" | "never";

export type IntuneSyncStatus = {
  state: IntuneSyncState;
  // In English, for the sync's own messages; the page translates the state.
  label: string;
  // Since the last check-in, when stale.
  days?: number;
  // An asset the sync could not link to a device (state "never").
  notLinked?: boolean;
};

// The message of a sync status in Intune.syncState.
export function getSyncStatusKey(
  status: IntuneSyncStatus,
): IntuneSyncState | "notLinked" {
  return status.notLinked ? "notLinked" : status.state;
}

type IntuneSyncFields = Pick<AssetDetail, "lastIntuneSync" | "missingInIntune">;

// How fresh the Intune data of a device is. Missing wins over everything:
// the last known sync time no longer matters once Intune lost the device.
export function getIntuneSyncStatus(
  asset: IntuneSyncFields,
  now: Date = new Date(),
): IntuneSyncStatus {
  if (asset.missingInIntune) {
    return { state: "missing", label: "No longer in Intune" };
  }
  if (!asset.lastIntuneSync) {
    return { state: "never", label: "Never checked in with Intune" };
  }
  const days = daysBetween(asset.lastIntuneSync, now);
  if (days > INTUNE_STALE_AFTER_DAYS) {
    return {
      state: "stale",
      label: `No check-in with Intune for ${days} days`,
      days,
    };
  }
  return { state: "synced", label: "Checked in with Intune recently" };
}

// A device that should be in Intune (e.g. a PC) but is not linked to an
// Intune device yet. A linked one has the Intune card instead (as has one
// the sync found a problem with, to sync it again once fixed).
export function isNotInIntune(asset: AssetDetail): boolean {
  return (
    getAssetTypeConfig(asset.type).enrolledInIntune === true &&
    !isIntuneManaged(asset)
  );
}

// ─── Detail sections ─────────────────────────────────────────────────────────

export type DetailField = {
  label: string;
  // A date is shown as relative time ("2 hours ago"), exact on hover.
  value: string | number | Date | null;
  // Identifiers (serials, IMEIs, versions) read better in a monospace font.
  mono?: boolean;
  // Adds a copy button, for values often pasted elsewhere (serial, IMEI).
  copyable?: boolean;
  // Makes the value a link, e.g. mailto: or tel:.
  href?: string;
};

// Translates the detail labels; a page passes getTranslations("AssetDetail").
export type DetailTranslator = Awaited<
  ReturnType<typeof getTranslations<"AssetDetail">>
>;

export type DetailSection = {
  title: string;
  // System the fields come from; its icon is shown next to the title.
  source?: AssetSource;
  // How fresh the data is: colors that icon, and editors can sync the record
  // from the title.
  syncStatus?: IntuneSyncStatus;
  // Opens the record in that system.
  link?: { label: string; href: string };
  // Fields owned by another system (e.g. Intune) cannot be edited here.
  readOnly?: boolean;
  // What the last sync found wrong, shown above the fields.
  problem?: string;
  fields: DetailField[];
};

// "+994 50 123 45 67" → "tel:+994501234567"
function getPhoneHref(phoneNumber: string | null): string | undefined {
  return phoneNumber ? `tel:${phoneNumber.replace(/[^\d+]/g, "")}` : undefined;
}

// Purchase cost and currency, e.g. "1,480.00 ₼".
const costFormat = new Intl.NumberFormat("en-GB", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatCost(cost: Prisma.Decimal): string {
  return `${costFormat.format(Number(cost))} ₼`;
}

function formatPurchase(asset: AssetDetail): string | null {
  const parts = [
    asset.purchaseDate && formatDate(asset.purchaseDate),
    asset.purchaseCost && formatCost(asset.purchaseCost),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

// "Until 14 Mar 2027", or "Ended 14 Mar 2025" once it is over.
function formatWarranty(asset: AssetDetail, t: DetailTranslator) {
  if (!asset.warrantyEnd) return null;
  const date = formatDate(asset.warrantyEnd);
  return getWarrantyDaysLeft(asset.warrantyEnd) < 0
    ? t("warrantyEnded", { date })
    : t("warrantyUntil", { date });
}

// "3 years 7 months", "5 months", "under a month".
function formatAge(purchaseDate: Date, t: DetailTranslator): string {
  const { years, months } = getAge(purchaseDate);
  return t("age", { years, months });
}

// Fields every asset has.
function buildDetailsSection(
  asset: AssetDetail,
  t: DetailTranslator,
): DetailSection {
  return {
    title: t("sections.details"),
    fields: [
      {
        label: t("fields.serial"),
        value: asset.serial,
        mono: true,
        copyable: true,
      },
      { label: t("fields.model"), value: formatModelName(asset.model) },
      {
        label: t("fields.category"),
        value: asset.model?.category.name ?? null,
      },
      { label: t("fields.company"), value: asset.company?.name ?? null },
      { label: t("fields.location"), value: asset.location?.name ?? null },
      { label: t("fields.purchased"), value: formatPurchase(asset) },
      {
        label: t("fields.age"),
        value: asset.purchaseDate && formatAge(asset.purchaseDate, t),
      },
      { label: t("fields.warranty"), value: formatWarranty(asset, t) },
    ],
  };
}

// Fields of one asset type, next to the common details. Null: nothing extra.
const typeSections: Record<
  AssetType,
  (asset: AssetDetail, t: DetailTranslator) => DetailSection | null
> = {
  PC: () => null,
  MONITOR: () => null,
  PRINTER: () => null,
  PHONE: (asset, t) => ({
    title: t("sections.phone"),
    fields: [
      { label: "IMEI", value: asset.imei, mono: true, copyable: true },
      {
        label: t("fields.phoneNumber"),
        value: asset.phoneNumber,
        mono: true,
        copyable: true,
        href: getPhoneHref(asset.phoneNumber),
      },
      { label: t("fields.os"), value: asset.operatingSystem },
    ],
  }),
  VM: (asset, t) => ({
    title: t("sections.vm"),
    fields: [
      { label: t("fields.name"), value: asset.name },
      { label: t("fields.os"), value: asset.operatingSystem },
      { label: t("fields.host"), value: asset.vmHost },
      { label: "vCPU", value: asset.vCpu },
      {
        label: "RAM",
        value: asset.ramGb === null ? null : `${asset.ramGb} GB`,
      },
    ],
  }),
  ACCESS_POINT: () => null,
  CAMERA: () => null,
  OTHER: () => null,
};

// An asset the sync could not link, e.g. as its serial differs from the
// device named after its tag.
const NOT_LINKED_STATUS: IntuneSyncStatus = {
  state: "never",
  label: "Not linked to an Intune device",
  notLinked: true,
};

// Shown for any asset linked to Intune, whatever its type or source, and for
// one the sync could not link: its problem, and the title to sync it again
// once fixed.
function buildIntuneSection(
  asset: AssetDetail,
  t: DetailTranslator,
  tSync: SyncTranslator,
): DetailSection | null {
  const problem = asset.intuneSyncProblem ?? undefined;
  if (!isIntuneManaged(asset)) {
    return problem
      ? {
          title: "Intune",
          source: "INTUNE",
          syncStatus: NOT_LINKED_STATUS,
          problem,
          fields: [],
        }
      : null;
  }

  const intuneUrl = getIntuneDeviceUrl(asset);
  const syncStatus = getIntuneSyncStatus(asset);
  return {
    title: "Intune",
    source: "INTUNE",
    syncStatus,
    readOnly: true,
    link: intuneUrl ? { label: t("openInIntune"), href: intuneUrl } : undefined,
    problem,
    fields: [
      { label: t("fields.deviceName"), value: asset.name },
      { label: t("fields.os"), value: asset.operatingSystem },
      { label: t("fields.osVersion"), value: asset.osVersion, mono: true },
      ...(asset.secondaryOperatingSystem
        ? [
            {
              label: t("fields.secondOs"),
              value: joinOsName(
                asset.secondaryOperatingSystem,
                asset.secondaryOsVersion,
              ),
            },
          ]
        : []),
      { label: t("fields.lastSync"), value: asset.lastIntuneSync },
      {
        label: t("fields.syncStatus"),
        value: tSync(getSyncStatusKey(syncStatus), {
          days: syncStatus.days ?? 0,
        }),
      },
    ],
  };
}

// Translates sync states; a page passes getTranslations("Intune.syncState").
export type SyncTranslator = Awaited<
  ReturnType<typeof getTranslations<"Intune.syncState">>
>;

// Cards of the detail page, in display order.
export function buildDetailSections(
  asset: AssetDetail,
  t: DetailTranslator,
  tSync: SyncTranslator,
): DetailSection[] {
  return [
    buildDetailsSection(asset, t),
    typeSections[asset.type](asset, t),
    buildIntuneSection(asset, t, tSync),
  ].filter((section) => section !== null);
}

// ─── History ─────────────────────────────────────────────────────────────────

// One changed field of an UPDATED or SYNC event, stored in AssetEvent.changes as
// an array. Values are saved as shown at the time (e.g. the location's name),
// so history stays true after a location or status is renamed.
export type FieldChange = {
  field: string;
  from: string | null;
  to: string | null;
};

function isTextOrNull(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isFieldChange(value: unknown): value is FieldChange {
  return (
    typeof value === "object" &&
    value !== null &&
    "field" in value &&
    "from" in value &&
    "to" in value &&
    typeof value.field === "string" &&
    isTextOrNull(value.from) &&
    isTextOrNull(value.to)
  );
}

// The column is free JSON, so anything not in the expected shape is skipped.
export function parseFieldChanges(changes: Prisma.JsonValue): FieldChange[] {
  return Array.isArray(changes) ? changes.filter(isFieldChange) : [];
}

export const assetEventSelect = {
  id: true,
  type: true,
  createdAt: true,
  changes: true,
  note: true,
  actor: { select: { id: true, displayName: true } },
  targetUser: { select: { id: true, displayName: true } },
} satisfies Prisma.AssetEventSelect;

type AssetEventRow = Prisma.AssetEventGetPayload<{
  select: typeof assetEventSelect;
}>;

export type AssetHistoryEvent = Omit<AssetEventRow, "changes"> & {
  changes: FieldChange[];
};

// Newest first; events saved in the same moment keep the order they were written.
const newestFirst = [
  { createdAt: "desc" },
  { id: "desc" },
] satisfies Prisma.AssetEventOrderByWithRelationInput[];

export async function listAssetHistory(
  assetId: number,
  // Only the newest ones, e.g. on the scan page; all by default.
  limit?: number,
): Promise<AssetHistoryEvent[]> {
  const events = await prisma.assetEvent.findMany({
    where: { assetId },
    select: assetEventSelect,
    orderBy: newestFirst,
    take: limit,
  });
  return events.map((event) => ({
    ...event,
    changes: parseFieldChanges(event.changes),
  }));
}

// Events of many assets (a person's page, the dashboard) also say which
// asset each one is about.
const eventWithAssetSelect = {
  ...assetEventSelect,
  asset: {
    select: {
      id: true,
      type: true,
      assetTag: true,
      name: true,
      model: assetListSelect.model,
    },
  },
} satisfies Prisma.AssetEventSelect;

export type AssetEventWithAsset = AssetHistoryEvent & {
  asset: Prisma.AssetEventGetPayload<{
    select: typeof eventWithAssetSelect;
  }>["asset"];
};

// Events across assets, newest first; `take` keeps only the latest few.
export async function listAssetEvents(
  where: Prisma.AssetEventWhereInput,
  take?: number,
): Promise<AssetEventWithAsset[]> {
  const events = await prisma.assetEvent.findMany({
    where,
    select: eventWithAssetSelect,
    orderBy: newestFirst,
    take,
  });
  return events.map((event) => ({
    ...event,
    changes: parseFieldChanges(event.changes),
  }));
}
