import type { getTranslations } from "next-intl/server";
import {
  formatAssetTag,
  getAssetTypeConfig,
  type TagSeries,
} from "@/lib/assets/asset-types";
import type { AssetType } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

// The tag after the highest one in use, e.g. "PC-00042" after "PC-00041".
// Tags not in the usual form (e.g. "PC-OLD") are skipped. The tag is only a
// suggestion: two people may get the same one, and the second save is then
// refused by the unique tag (see createAsset).
async function getNextAssetTag(tagPrefix: string): Promise<string> {
  const assets = await prisma.asset.findMany({
    where: { assetTag: { startsWith: tagPrefix } },
    select: { assetTag: true },
  });

  const highest = Math.max(
    0,
    ...assets.map(({ assetTag }) => {
      const sequence = assetTag?.slice(tagPrefix.length) ?? "";
      return /^\d+$/.test(sequence) ? Number(sequence) : 0;
    }),
  );
  return formatAssetTag(tagPrefix, highest + 1);
}

export type NextAssetTag = { series: TagSeries; tag: string };

// The next free tag of each series of the type, the usual one first; empty
// for types without a label.
export function getNextAssetTags(type: AssetType): Promise<NextAssetTag[]> {
  return Promise.all(
    getAssetTypeConfig(type).tagSeries.map(async (series) => ({
      series,
      tag: await getNextAssetTag(series.prefix),
    })),
  );
}

// The tag field's hint on a new asset of a type with more than one series:
// the next free tag of the others too. Undefined keeps the usual hint.
export function getNewAssetTagHint(
  nextTags: NextAssetTag[],
  t: Awaited<ReturnType<typeof getTranslations<"AssetForm">>>,
): string | undefined {
  const others = nextTags.slice(1).map(({ tag }) => tag);
  if (others.length === 0) return undefined;
  return t("hint.assetTagSeries", { tags: others.join(", ") });
}
