import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AssetList, AssetListFallback } from "@/components/assets/asset-list";
import { PageHeader } from "@/components/layout/page-header";
import { ListPage } from "@/components/shared/list-layout";
import { RequirePermission } from "@/components/shared/require-permission";
import { Button } from "@/components/ui/button";
import {
  assetTypeConfigs,
  getAssetTypeBySlug,
  getAssetTypePath,
  getNewAssetPath,
} from "@/lib/assets/asset-types";

// All valid slugs are known up front, so every type page is prerendered at build time.
export function generateStaticParams() {
  return assetTypeConfigs.map(({ slug }) => ({ type: slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/assets/[type]">): Promise<Metadata> {
  const { type } = await params;
  const config = getAssetTypeBySlug(type);
  if (!config) return {};
  const t = await getTranslations("AssetTypes");
  return { title: t(config.type) };
}

export default async function AssetTypePage({
  params,
  searchParams,
}: PageProps<"/[locale]/assets/[type]">) {
  const { type } = await params;
  const config = getAssetTypeBySlug(type);
  if (!config) notFound();
  const t = await getTranslations();

  return (
    <ListPage>
      <PageHeader
        title={t(`AssetTypes.${config.type}`)}
        actions={
          <RequirePermission permission="asset:edit">
            <Button
              nativeButton={false}
              render={<Link href={getNewAssetPath(config.slug)} />}
            >
              <Plus aria-hidden />
              {t(`Assets.new.${config.type}`)}
            </Button>
          </RequirePermission>
        }
      />

      <Suspense fallback={<AssetListFallback />}>
        <AssetList
          type={config.type}
          basePath={getAssetTypePath(config.slug)}
          searchParams={searchParams}
        />
      </Suspense>
    </ListPage>
  );
}
