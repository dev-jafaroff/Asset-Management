import { connection } from "next/server";
import {
  AssetLink,
  History,
  HistoryFallback,
  PersonLink,
  type HistorySubject,
} from "@/components/assets/asset-history";
import type { AssetEventWithAsset } from "@/lib/assets/asset-detail";
import { listRecentActivity } from "@/lib/dashboard/queries";

const TITLE = "Recent activity";

// The asset, and for a checkout or checkin the person too, e.g.
// "PC-00016 to Shane Predovic". Both link to their pages.
const recentEventSubject: HistorySubject<AssetEventWithAsset> = (
  event,
  style,
) => (
  <>
    <AssetLink asset={event.asset} />
    {style.targetPreposition && event.targetUser && (
      <>
        {` ${style.targetPreposition} `}
        <PersonLink person={event.targetUser} />
      </>
    )}
  </>
);

export async function RecentActivity() {
  // Live data: rendered per request, never prerendered.
  await connection();
  const events = await listRecentActivity();
  return <History title={TITLE} events={events} subject={recentEventSubject} />;
}

export function RecentActivityFallback() {
  return <HistoryFallback title={TITLE} />;
}
