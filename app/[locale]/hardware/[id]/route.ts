import { notFound, redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { findLegacyAsset } from "@/lib/assets/asset-detail";
import { getAssetPath } from "@/lib/assets/asset-types";
import { getPositiveIntParam } from "@/lib/search-params";

// The old Snipe-IT QR labels hold https://<old domain>/hardware/<Snipe-IT id>.
// Once that domain points here, a scan opens the migrated asset's page.
export async function GET(
  _request: NextRequest,
  ctx: RouteContext<"/[locale]/hardware/[id]">,
) {
  const snipeId = getPositiveIntParam(await ctx.params, "id");
  const asset = snipeId === undefined ? null : await findLegacyAsset(snipeId);
  if (!asset) notFound();
  redirect(getAssetPath(asset.type, asset.id));
}
