import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { AssetTypeIcon } from "@/components/assets/asset-icons";
import { UserAvatar } from "@/components/shared/user-avatar";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getAssetPath } from "@/lib/assets/asset-types";
import { getAssetDisplayName } from "@/lib/assets/format";
import {
  LONG_UNAVAILABLE_DAYS,
  listInactiveHolders,
  listIntuneHolderMismatches,
  listIntuneSyncProblems,
  listLongUnavailableAssets,
  listMissingInIntune,
  listNotSeenInIntune,
  listWarrantyEndingSoon,
  NOT_SEEN_IN_INTUNE_DAYS,
  WARRANTY_ENDING_DAYS,
} from "@/lib/dashboard/queries";
import { getUserPath } from "@/lib/users/queries";

type AttentionItem = {
  key: string;
  href: string;
  icon: ReactNode;
  label: string;
  // Why it is listed, e.g. "In repair for 21 days".
  detail: string;
};

type AttentionGroup = {
  title: string;
  // What to do about it, under the title.
  hint: string;
  items: AttentionItem[];
};

// Things to follow up: assets out of use for long, handed-out devices not
// turned on for long, warranties about to end, people who left with assets,
// devices held by someone other than Intune says, devices the Intune sync
// found a problem with or lost. Groups with nothing in them are left out.
export async function NeedsAttention() {
  // Live data and today's date: rendered per request, never prerendered.
  await connection();
  const [
    unavailable,
    notSeen,
    warrantyEnding,
    inactiveHolders,
    missing,
    holderMismatches,
    problems,
    t,
  ] = await Promise.all([
    listLongUnavailableAssets(),
    listNotSeenInIntune(),
    listWarrantyEndingSoon(),
    listInactiveHolders(),
    listMissingInIntune(),
    listIntuneHolderMismatches(),
    listIntuneSyncProblems(),
    getTranslations(),
  ]);

  const groups: AttentionGroup[] = [
    {
      title: t("Dashboard.attention.longUnavailable.title"),
      hint: t("Dashboard.attention.longUnavailable.hint", {
        days: LONG_UNAVAILABLE_DAYS,
      }),
      items: unavailable.map((asset) => ({
        key: `asset-${asset.id}`,
        href: getAssetPath(asset.type, asset.id),
        icon: <AssetTypeIcon type={asset.type} />,
        label: getAssetDisplayName(asset),
        detail: t("Dashboard.attention.longUnavailable.detail", {
          status: asset.status.name,
          days: asset.days,
        }),
      })),
    },
    {
      title: t("Dashboard.attention.notSeen.title"),
      hint: t("Dashboard.attention.notSeen.hint", {
        days: NOT_SEEN_IN_INTUNE_DAYS,
      }),
      items: notSeen.map((asset) => ({
        key: `not-seen-${asset.id}`,
        href: getAssetPath(asset.type, asset.id),
        icon: <AssetTypeIcon type={asset.type} />,
        label: getAssetDisplayName(asset),
        // e.g. "45 days · Jane Doe"
        detail: [
          t("Counts.day", { count: asset.days }),
          asset.assignedTo?.displayName,
        ]
          .filter(Boolean)
          .join(" · "),
      })),
    },
    {
      title: t("Dashboard.attention.warranty.title"),
      hint: t("Dashboard.attention.warranty.hint", {
        days: WARRANTY_ENDING_DAYS,
      }),
      items: warrantyEnding.map((asset) => ({
        key: `warranty-${asset.id}`,
        href: getAssetPath(asset.type, asset.id),
        icon: <AssetTypeIcon type={asset.type} />,
        label: getAssetDisplayName(asset),
        detail:
          asset.daysLeft === 0
            ? t("Dashboard.attention.warranty.lastDay")
            : t("Dashboard.attention.warranty.daysLeft", {
                days: asset.daysLeft,
              }),
      })),
    },
    {
      title: t("Dashboard.attention.inactiveHolders.title"),
      hint: t("Dashboard.attention.inactiveHolders.hint"),
      items: inactiveHolders.map((user) => ({
        key: `user-${user.id}`,
        href: getUserPath(user.id),
        icon: <UserAvatar name={user.displayName} size="sm" />,
        label: user.displayName,
        // e.g. "IT · 2 assets · 1 accessory"; a count of 0 is left out.
        detail: [
          user.department,
          user._count.assignedAssets > 0 &&
            t("Counts.asset", { count: user._count.assignedAssets }),
          user.heldAccessories > 0 &&
            t("Counts.accessory", { count: user.heldAccessories }),
        ]
          .filter(Boolean)
          .join(" · "),
      })),
    },
    {
      title: t("Dashboard.attention.holderMismatch.title"),
      hint: t("Dashboard.attention.holderMismatch.hint"),
      items: holderMismatches.map((asset) => ({
        key: `holder-${asset.id}`,
        href: getAssetPath(asset.type, asset.id),
        icon: <AssetTypeIcon type={asset.type} />,
        label: getAssetDisplayName(asset),
        detail: `Intune: ${asset.intuneUser}`,
      })),
    },
    {
      title: t("Dashboard.attention.syncProblems.title"),
      hint: t("Dashboard.attention.syncProblems.hint"),
      items: problems.map((asset) => ({
        key: `problem-${asset.id}`,
        href: getAssetPath(asset.type, asset.id),
        icon: <AssetTypeIcon type={asset.type} />,
        label: getAssetDisplayName(asset),
        detail: asset.intuneSyncProblem ?? "",
      })),
    },
    {
      title: t("Dashboard.attention.missing.title"),
      hint: t("Dashboard.attention.missing.hint"),
      items: missing.map((asset) => ({
        key: `intune-${asset.id}`,
        href: getAssetPath(asset.type, asset.id),
        icon: <AssetTypeIcon type={asset.type} />,
        label: getAssetDisplayName(asset),
        detail: asset.status.name,
      })),
    },
  ].filter((group) => group.items.length > 0);

  const total = groups.reduce((sum, group) => sum + group.items.length, 0);

  return (
    <NeedsAttentionCard count={total}>
      {groups.length === 0 ? (
        <p className="flex items-center gap-2 text-muted-foreground">
          <CircleCheck aria-hidden className="size-4 text-emerald-600" />
          {t("Dashboard.attention.nothing")}
        </p>
      ) : (
        <div className="flex flex-col gap-5">
          {groups.map((group) => (
            <AttentionSection key={group.title} group={group} />
          ))}
        </div>
      )}
    </NeedsAttentionCard>
  );
}

async function NeedsAttentionCard({
  count,
  children,
}: {
  count?: number;
  children: ReactNode;
}) {
  const t = await getTranslations();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Dashboard.attention.title")}</CardTitle>
        {count !== undefined && count > 0 && (
          <CardAction className="text-xs text-muted-foreground">
            {t("Counts.item", { count })}
          </CardAction>
        )}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function AttentionSection({ group }: { group: AttentionGroup }) {
  return (
    <section>
      <h3 className="text-sm font-medium">{group.title}</h3>
      <p className="text-xs text-muted-foreground">{group.hint}</p>
      <ul className="-mx-2 mt-2 flex flex-col">
        {group.items.map((item) => (
          <li key={item.key}>
            <Link
              href={item.href}
              className="flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-muted/50"
            >
              {item.icon}
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-primary">
                {item.label}
              </span>
              {/* A long detail (e.g. a sync problem) is cut, whole on hover. */}
              <span
                title={item.detail}
                className="max-w-2/3 truncate text-xs text-muted-foreground"
              >
                {item.detail}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export async function NeedsAttentionFallback() {
  const t = await getTranslations("Dashboard.attention");
  return (
    <NeedsAttentionCard>
      <p className="text-muted-foreground">{t("loading")}</p>
    </NeedsAttentionCard>
  );
}
