import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import {
  AssetLink,
  EventTarget,
  History,
  HistoryFallback,
  type HistorySubject,
} from "@/components/assets/asset-history";
import type { AssetEventWithAsset } from "@/lib/assets/asset-detail";
import { listRecentActivity } from "@/lib/dashboard/queries";

// The asset, and for a checkout or checkin the person too, e.g.
// "PC-00016 to Shane Predovic". Both link to their pages.
const recentEventSubject: HistorySubject<AssetEventWithAsset> = (event) => (
  <>
    <AssetLink asset={event.asset} />{" "}
    <EventTarget type={event.type} person={event.targetUser} />
  </>
);

export async function RecentActivity() {
  // Live data: rendered per request, never prerendered.
  await connection();
  const [events, t] = await Promise.all([
    listRecentActivity(),
    getTranslations("Dashboard"),
  ]);
  return (
    <History
      title={t("recentActivity")}
      events={events}
      subject={recentEventSubject}
    />
  );
}

export async function RecentActivityFallback() {
  const t = await getTranslations("Dashboard");
  return <HistoryFallback title={t("recentActivity")} />;
}
