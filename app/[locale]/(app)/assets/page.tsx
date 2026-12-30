import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AssetList, AssetListFallback } from "@/components/assets/asset-list";
import { PageHeader } from "@/components/layout/page-header";
import { ListPage } from "@/components/shared/list-layout";
import { ASSETS_PATH } from "@/lib/assets/asset-types";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Assets");
  return { title: t("allTitle") };
}

export default async function AllAssetsPage({
  searchParams,
}: PageProps<"/[locale]/assets">) {
  const t = await getTranslations("Assets");
  return (
    <ListPage>
      <PageHeader title={t("allTitle")} description={t("allDescription")} />

      <Suspense fallback={<AssetListFallback />}>
        <AssetList basePath={ASSETS_PATH} searchParams={searchParams} />
      </Suspense>
    </ListPage>
  );
}
