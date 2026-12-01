import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LabelArt } from "@/components/assets/asset-label";
import { PrintButton } from "@/components/shared/print-button";
import { Button } from "@/components/ui/button";
import { ASSETS_PATH, getAssetPath } from "@/lib/assets/asset-types";
import { getCurrentUser } from "@/lib/current-user";
import {
  getLabelPrintPath,
  getTape,
  LABEL_ID_PARAM,
  LABEL_TAPE_PARAM,
  tapes,
  type Tape,
} from "@/lib/labels/tapes";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getParam, type SearchParams } from "@/lib/search-params";
import { cn, formatCount } from "@/lib/utils";

export const metadata: Metadata = { title: "Labels" };

type LabelsPageProps = PageProps<"/assets/labels">;

// ?id=7&id=9: the assets to print, as many as were selected.
function getAssetIds(params: SearchParams): number[] {
  const values = params[LABEL_ID_PARAM];
  const list = Array.isArray(values) ? values : values ? [values] : [];
  return [
    ...new Set(list.map(Number).filter((id) => Number.isInteger(id) && id > 0)),
  ];
}

// Outside the app layout: the labels, one per printed page, and a bar above
// them that is not printed. Read per request.
export default function LabelsPage({ searchParams }: LabelsPageProps) {
  return (
    <div className="min-h-screen bg-muted print:bg-white">
      <Suspense fallback={null}>
        <Labels searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Labels({ searchParams }: Pick<LabelsPageProps, "searchParams">) {
  const user = await getCurrentUser();
  if (!can(user.role, "asset:edit")) notFound();

  const params = await searchParams;
  const ids = getAssetIds(params);
  const tape = getTape(getParam(params, LABEL_TAPE_PARAM));
  // Only labeled assets have a label; phones and VMs are skipped.
  const assets = await prisma.asset.findMany({
    where: { id: { in: ids }, assetTag: { not: null } },
    select: { id: true, type: true, assetTag: true },
    orderBy: { assetTag: "asc" },
  });
  const skipped = ids.length - assets.length;
  const backHref =
    assets.length === 1
      ? getAssetPath(assets[0].type, assets[0].id)
      : ASSETS_PATH;

  return (
    <>
      {/* One printed page per label: the tape's width across, as long
          again, nothing around it. Overrides the A4 page of globals.css. */}
      <style>{`@page { size: ${tape.width}mm ${tape.width}mm; margin: 0; }`}</style>

      <LabelsToolbar
        ids={ids}
        tape={tape}
        backHref={backHref}
        backLabel={assets.length === 1 ? assets[0].assetTag : "Assets"}
      />
      <p className="mx-auto max-w-3xl px-4 pb-4 text-sm text-muted-foreground print:hidden">
        {formatCount(assets.length, "label")} on {tape.width} mm tape.
        {skipped > 0 &&
          ` ${formatCount(skipped, "selected asset")} without a tag ${skipped === 1 ? "has" : "have"} no label.`}
        <br />
        In the printer&apos;s Printing preferences: paper size and Length{" "}
        {tape.driverSize}, Portrait.
      </p>

      <div className="mx-auto flex max-w-3xl flex-wrap gap-4 px-4 pb-10 print:block print:p-0">
        {assets.map((asset) => (
          <section
            key={asset.id}
            className="flex shrink-0 break-after-page items-center justify-center bg-white shadow-sm print:shadow-none print:last:break-after-auto"
            style={{ width: `${tape.width}mm`, height: `${tape.width}mm` }}
          >
            <LabelArt
              assetTag={asset.assetTag ?? ""}
              style={{ width: `${tape.labelWidth}mm` }}
            />
          </section>
        ))}
      </div>
    </>
  );
}

// Back, the tape, and printing. Not printed.
function LabelsToolbar({
  ids,
  tape,
  backHref,
  backLabel,
}: {
  ids: number[];
  tape: Tape;
  backHref: string;
  backLabel: string | null;
}) {
  return (
    <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-4 print:hidden">
      <Button
        variant="ghost"
        size="sm"
        nativeButton={false}
        render={<Link href={backHref} />}
      >
        <ArrowLeft aria-hidden />
        {backLabel}
      </Button>

      <nav
        aria-label="Tape"
        className="flex overflow-hidden rounded-md border bg-card"
      >
        {tapes.map((option) => (
          <Link
            key={option.slug}
            href={getLabelPrintPath(ids, option)}
            replace
            aria-current={option === tape ? "page" : undefined}
            className={cn(
              "border-r px-3 py-1.5 text-sm last:border-r-0 hover:bg-muted",
              option === tape &&
                "bg-primary/10 font-semibold text-primary hover:bg-primary/10",
            )}
          >
            {option.label}
          </Link>
        ))}
      </nav>

      <PrintButton />
    </div>
  );
}
