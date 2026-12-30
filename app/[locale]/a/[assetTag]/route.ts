import { notFound, redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { findTaggedAsset } from "@/lib/assets/asset-detail";
import { getAssetPath } from "@/lib/assets/asset-types";

// New QR labels hold <LABEL_BASE_URL>/a/<asset tag> (lib/labels/qr.ts): a
// scan opens the asset's page. Signed-out people sign in first and come
// back here (proxy.ts).
export async function GET(
  _request: NextRequest,
  ctx: RouteContext<"/[locale]/a/[assetTag]">,
) {
  const { assetTag } = await ctx.params;
  const asset = await findTaggedAsset(assetTag);
  if (!asset) notFound();
  redirect(getAssetPath(asset.type, asset.id));
}
