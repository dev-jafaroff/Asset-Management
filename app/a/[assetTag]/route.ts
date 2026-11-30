import { notFound, redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { getTaggedAssetPath } from "@/lib/assets/asset-detail";

// New QR labels hold <LABEL_BASE_URL>/a/<asset tag> (lib/labels/qr.ts): a
// scan opens the asset's page. Signed-out people sign in first and come
// back here (proxy.ts).
export async function GET(
  _request: NextRequest,
  ctx: RouteContext<"/a/[assetTag]">,
) {
  const { assetTag } = await ctx.params;
  const path = await getTaggedAssetPath(assetTag);
  if (!path) notFound();
  redirect(path);
}
