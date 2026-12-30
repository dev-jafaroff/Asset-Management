import type { Metadata } from "next";
import { Suspense } from "react";
import { AssetList, AssetListFallback } from "@/components/assets/asset-list";
import { PageHeader } from "@/components/layout/page-header";
import { ListPage } from "@/components/shared/list-layout";
import { ASSETS_PATH } from "@/lib/assets/asset-types";

export const metadata: Metadata = {
  title: "All assets",
};

export default function AllAssetsPage({
  searchParams,
}: PageProps<"/[locale]/assets">) {
  return (
    <ListPage>
      <PageHeader
        title="All assets"
        description="Every asset across all types."
      />

      <Suspense fallback={<AssetListFallback />}>
        <AssetList basePath={ASSETS_PATH} searchParams={searchParams} />
      </Suspense>
    </ListPage>
  );
}
