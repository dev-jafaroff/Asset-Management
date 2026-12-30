import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AssetForm, AssetFormFallback } from "@/components/assets/asset-form";
import { PageHeader } from "@/components/layout/page-header";
import { getRouteAsset } from "@/lib/assets/asset-detail";
import { toAssetFormValues } from "@/lib/assets/asset-form";
import { getAssetFormOptions } from "@/lib/assets/asset-form-options";
import {
  ASSETS_PATH,
  getAssetPath,
  getAssetTypeConfig,
  getAssetTypePath,
  getEditAssetPath,
} from "@/lib/assets/asset-types";
import { getAssetDisplayName, isIntuneManaged } from "@/lib/assets/format";
import { getCurrentUser } from "@/lib/current-user";
import { can } from "@/lib/permissions";
import { updateAsset } from "../actions";

type EditAssetPageProps = PageProps<"/[locale]/assets/[type]/[id]/edit">;

export async function generateMetadata({
  params,
}: EditAssetPageProps): Promise<Metadata> {
  const asset = await getRouteAsset(await params, getEditAssetPath);
  const t = await getTranslations("AssetForm");
  return { title: t("editTitle", { name: getAssetDisplayName(asset) }) };
}

// The asset and the lists are read per request, so they stream in.
export default function EditAssetPage({ params }: EditAssetPageProps) {
  return (
    <div className="max-w-4xl">
      <Suspense fallback={<AssetFormFallback />}>
        <EditAssetContent params={params} />
      </Suspense>
    </div>
  );
}

async function EditAssetContent({
  params,
}: Pick<EditAssetPageProps, "params">) {
  const asset = await getRouteAsset(await params, getEditAssetPath);
  const assetPath = getAssetPath(asset.type, asset.id);
  const user = await getCurrentUser();
  // The "Edit" button is hidden too; this covers a typed or shared link.
  if (!can(user.role, "asset:edit")) redirect(assetPath);

  const config = getAssetTypeConfig(asset.type);
  const title = getAssetDisplayName(asset);
  const [options, t] = await Promise.all([
    getAssetFormOptions(),
    getTranslations(),
  ]);

  return (
    <>
      <PageHeader
        title={t("AssetForm.editTitle", { name: title })}
        breadcrumbs={[
          { label: t("Nav.assets"), href: ASSETS_PATH },
          {
            label: t(`AssetTypes.${asset.type}`),
            href: getAssetTypePath(config.slug),
          },
          { label: title, href: assetPath },
          { label: t("Common.edit") },
        ]}
      />
      {/* Next keeps a page's state when you leave it (React Activity), so a
          form opened again would show the values from before the last save.
          A new key on every save starts it from the saved record. */}
      <AssetForm
        key={asset.updatedAt.getTime()}
        type={asset.type}
        mode="edit"
        isIntuneManaged={isIntuneManaged(asset)}
        options={options}
        defaultValues={toAssetFormValues(asset)}
        action={updateAsset.bind(null, asset.id)}
        submitLabel={t("AssetForm.saveChanges")}
        cancelHref={assetPath}
      />
    </>
  );
}
