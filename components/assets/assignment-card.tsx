import { Building2, MapPin } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import {
  submitCheckin,
  submitCheckout,
} from "@/app/[locale]/(app)/assets/[type]/[id]/actions";
import { AssetTypeIcon, SourceIcon } from "@/components/assets/asset-icons";
import { CheckinDialog } from "@/components/assets/checkin-dialog";
import { CheckoutDialog } from "@/components/assets/checkout-dialog";
import { DateTime } from "@/components/shared/date-time";
import { IconTile } from "@/components/shared/icon-tile";
import { RequirePermission } from "@/components/shared/require-permission";
import { UserAvatar } from "@/components/shared/user-avatar";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  getCheckedOutAt,
  getIntuneHolderSuggestion,
  type AssetDetail,
  type IntuneHolderSuggestion,
} from "@/lib/assets/asset-detail";
import {
  getCheckinOptions,
  getHolderOptions,
} from "@/lib/assets/asset-form-options";
import {
  getAssetTypeConfig,
  type AssignTarget,
} from "@/lib/assets/asset-types";
import {
  getAssetDisplayName,
  getAssetHolder,
  getCheckoutBlocker,
} from "@/lib/assets/format";

// People get their initials; companies and locations an icon.
const holderAvatars: Record<AssignTarget, (holder: string) => ReactNode> = {
  user: (holder) => <UserAvatar name={holder} />,
  company: () => <IconTile icon={Building2} size="md" />,
  location: () => <IconTile icon={MapPin} size="md" />,
};

// The person's email opens a new mail.
function UserHolderDetails({ user }: { user: AssetDetail["assignedTo"] }) {
  if (!user) return null;
  const role = [user.department, user.jobTitle].filter(Boolean).join(" · ");
  return (
    <>
      {role}
      {role && user.email && " · "}
      {user.email && (
        <a
          href={`mailto:${user.email}`}
          className="hover:text-primary hover:underline"
        >
          {user.email}
        </a>
      )}
    </>
  );
}

// Second line under the holder: who the person is, or what kind of holder
// it is ("Company", "Location").
async function HolderDetails({
  asset,
  assignTo,
}: {
  asset: AssetDetail;
  assignTo: AssignTarget;
}) {
  if (assignTo === "user") return <UserHolderDetails user={asset.assignedTo} />;
  const t = await getTranslations("Assignment.kind");
  return t(assignTo);
}

// Check out when the asset is free, check in when it is handed out; only
// for roles that may. In the card's header by default; a page can place it
// elsewhere, e.g. next to "Scan next".
export function AssignmentActions({ asset }: { asset: AssetDetail }) {
  return (
    <RequirePermission permission="asset:edit">
      <CheckInOrOutDialog asset={asset} />
    </RequirePermission>
  );
}

// The lists are only loaded for people who may use them.
async function CheckInOrOutDialog({ asset }: { asset: AssetDetail }) {
  const suggestion = await getIntuneHolderSuggestion(asset);
  const { assignTo } = getAssetTypeConfig(asset.type);
  const holder = getAssetHolder(asset);
  const assetName = getAssetDisplayName(asset);
  const t = await getTranslations("Assignment");

  if (holder) {
    const { statuses, defaultStatusId } = await getCheckinOptions();
    return (
      <CheckinDialog
        title={t("checkInTitle", { name: assetName })}
        description={t("checkInDescription", { holder })}
        statuses={statuses}
        defaultStatusId={defaultStatusId}
        onSubmit={submitCheckin.bind(null, asset.id)}
      />
    );
  }
  if (getCheckoutBlocker(asset)) return null;
  return (
    <CheckoutDialog
      title={t("checkOutTitle", { name: assetName })}
      description={t("checkOutDescription", { target: assignTo })}
      assignTo={assignTo}
      holders={await getHolderOptions(assignTo)}
      // Intune's primary user, ready to confirm.
      defaultHolderId={suggestion?.user?.id}
      onSubmit={submitCheckout.bind(null, asset.id)}
    />
  );
}

// Who Intune says uses the device, when that is not its holder here. The
// holder is changed by hand: checkout preselects them when it is free.
async function IntuneHolderHint({
  suggestion,
}: {
  suggestion: IntuneHolderSuggestion;
}) {
  const t = await getTranslations("Assignment.intune");
  const name = suggestion.user?.displayName ?? suggestion.email;
  const situation = suggestion.isHeldByOther
    ? "heldByOther"
    : suggestion.user
      ? "free"
      : "unknown";

  return (
    <p className="mt-4 flex items-start gap-2 border-t pt-3 text-xs text-muted-foreground">
      <SourceIcon
        source="INTUNE"
        className="mt-px size-3.5 shrink-0 text-primary"
      />
      <span>
        {t.rich(situation, {
          name: () => (
            <span className="font-medium text-foreground">{name}</span>
          ),
        })}
        {!suggestion.user && ` ${t("notEmployee")}`}
      </span>
    </p>
  );
}

type AssignmentCardProps = {
  asset: AssetDetail;
  // False when the page shows AssignmentActions elsewhere.
  showActions?: boolean;
};

// Who or where holds the asset, with check out / check in for editors.
// Shared by the asset's page and the scan page; both reload after a
// checkout or checkin, so the card shows the new holder.
export async function AssignmentCard({
  asset,
  showActions = true,
}: AssignmentCardProps) {
  const suggestion = await getIntuneHolderSuggestion(asset);
  const { assignTo } = getAssetTypeConfig(asset.type);
  const holder = getAssetHolder(asset);
  const checkedOutAt = getCheckedOutAt(asset);
  // Free, but not ready to hand out, e.g. In repair.
  const blocked = !holder && getCheckoutBlocker(asset) !== null;
  const t = await getTranslations("Assignment");

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        {showActions && (
          <CardAction>
            <AssignmentActions asset={asset} />
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {holder ? (
          <div className="flex flex-wrap items-center gap-3">
            {holderAvatars[assignTo](holder)}
            <div className="min-w-0 flex-1">
              <p className="font-medium">{holder}</p>
              <p className="text-xs text-muted-foreground">
                <HolderDetails asset={asset} assignTo={assignTo} />
              </p>
            </div>
            {checkedOutAt && (
              <p className="text-right text-xs text-muted-foreground">
                {t("checkedOut")}
                <br />
                <DateTime
                  date={checkedOutAt}
                  className="font-medium text-foreground"
                />
              </p>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <AssetTypeIcon type={asset.type} size="md" />
            <div className="text-muted-foreground">
              <p>{t("notAssigned", { target: assignTo })}</p>
              {blocked && (
                <p className="text-xs">
                  {t("blocked", { status: asset.status.name })}
                </p>
              )}
            </div>
          </div>
        )}
        {suggestion && <IntuneHolderHint suggestion={suggestion} />}
      </CardContent>
    </Card>
  );
}
