import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ActNote } from "@/components/print/act-note";
import {
  actCellClassName,
  ActDetail,
  ActHeader,
  ActHeaderCell,
  ActPaper,
  ActSignatures,
} from "@/components/print/act-parts";
import { PrintButton } from "@/components/shared/print-button";
import { Button } from "@/components/ui/button";
import { ASSETS_PATH, getAssetPath } from "@/lib/assets/asset-types";
import {
  REPAIR_ACT_ID_PARAM,
  repairActSelect,
  toRepairActItem,
  type RepairActItem,
} from "@/lib/assets/repair-act";
import { getCurrentUser } from "@/lib/current-user";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getIdParams } from "@/lib/search-params";
import { cn, formatCount, formatDate, formatSortableDate } from "@/lib/utils";

const TITLE = "Repair handover act";

type RepairActPageProps = PageProps<"/[locale]/assets/repair-act">;

// Also the file name "Save as PDF" suggests, e.g.
// "Repair handover act - 2026-12-25".
export async function generateMetadata(): Promise<Metadata> {
  // Today's date: read per request, never prerendered.
  await connection();
  return {
    title: { absolute: `${TITLE} - ${formatSortableDate(new Date())}` },
  };
}

// Outside the app layout: only the paper, and a bar above it that is not
// printed. Read per request.
export default function RepairActPage({ searchParams }: RepairActPageProps) {
  return (
    <div className="min-h-screen bg-muted print:bg-white">
      <Suspense fallback={null}>
        <RepairAct searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function RepairAct({
  searchParams,
}: Pick<RepairActPageProps, "searchParams">) {
  // IT staff send devices to the service.
  const itPerson = await getCurrentUser();
  if (!can(itPerson.role, "asset:edit")) notFound();

  // ?id=7&id=9: the devices selected in the list.
  const ids = getIdParams(await searchParams, REPAIR_ACT_ID_PARAM);
  // Only devices out of use; one put back in use meanwhile is left out.
  const assets = await prisma.asset.findMany({
    where: { id: { in: ids }, status: { type: "UNDEPLOYABLE" } },
    select: repairActSelect,
    // Grouped by company, as each has its own contract with the service.
    orderBy: [
      { company: { name: "asc" } },
      { assetTag: "asc" },
      { name: "asc" },
    ],
  });
  const items = assets.map(toRepairActItem);
  const skipped = ids.length - items.length;

  return (
    <>
      <RepairActToolbar items={items} skipped={skipped} />

      <ActPaper>
        <ActHeader title={TITLE} date={formatDate(new Date())} />

        <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-1">
          <ActDetail label="From" value="IT department" />
          <ActDetail label="To" value="Service company" />
          <ActDetail
            label="Devices"
            value={formatCount(items.length, "device")}
          />
        </dl>

        <p>
          The devices listed below are handed over to the service company for
          repair, each under the contract of the company it belongs to, with the
          problem noted next to it.
        </p>

        <RepairTable items={items} />

        <ActNote placeholder="Optional: anything the service should know, e.g. return by 15 January. Printed as typed; left empty, the paper gets lines to write on." />

        <ActSignatures
          giver={{ role: "IT department", name: itPerson.displayName }}
          receiver={{ role: "Service company" }}
        />
      </ActPaper>
    </>
  );
}

// Back to the list, a word on left-out devices, and printing. Not printed.
function RepairActToolbar({
  items,
  skipped,
}: {
  items: RepairActItem[];
  skipped: number;
}) {
  const [only] = items;
  const backHref =
    items.length === 1 && only ? getAssetPath(only.type, only.id) : ASSETS_PATH;

  return (
    <div className="mx-auto flex w-[210mm] max-w-full flex-col gap-2 py-4 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href={backHref} />}
        >
          <ArrowLeft aria-hidden />
          {items.length === 1 && only ? (only.asset ?? "Asset") : "Assets"}
        </Button>
        <PrintButton />
      </div>
      {skipped > 0 && (
        <p className="text-sm text-muted-foreground">
          {formatCount(skipped, "selected asset")} left out: no longer in repair
          or broken.
        </p>
      )}
    </div>
  );
}

const headers = [
  "No.",
  "Item",
  "Asset",
  "Model",
  "Serial",
  "Company",
  "Problem",
] as const;

function RepairTable({ items }: { items: RepairActItem[] }) {
  return (
    <table className="w-full border-collapse text-left">
      <thead className="bg-neutral-100 print:bg-neutral-100">
        <tr>
          {headers.map((header) => (
            <ActHeaderCell key={header}>{header}</ActHeaderCell>
          ))}
        </tr>
      </thead>
      <tbody>
        {items.length === 0 ? (
          <tr>
            <td colSpan={headers.length} className={actCellClassName}>
              No devices in repair or broken among those selected.
            </td>
          </tr>
        ) : (
          items.map((item, index) => (
            <tr key={item.id} className="break-inside-avoid">
              <td className={cn(actCellClassName, "w-10 tabular-nums")}>
                {index + 1}
              </td>
              <td className={actCellClassName}>{item.item}</td>
              <td className={cn(actCellClassName, "whitespace-nowrap")}>
                {item.asset ?? "—"}
              </td>
              <td className={actCellClassName}>{item.model ?? "—"}</td>
              <td className={cn(actCellClassName, "font-mono text-[9pt]")}>
                {item.serial ?? "—"}
              </td>
              <td className={actCellClassName}>{item.company ?? "—"}</td>
              {/* Room to write by hand when none was written in the list. */}
              <td className={cn(actCellClassName, "w-[30%]")}>
                {item.problem}
              </td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
}
