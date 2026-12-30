import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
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
import { getCurrentUser } from "@/lib/current-user";
import { can } from "@/lib/permissions";
import {
  getHandoverActPath,
  getHandoverItems,
  handoverActKinds,
  handoverActs,
  isHandoverActKind,
  type HandoverActKind,
  type HandoverItem,
} from "@/lib/users/handover-acts";
import {
  getRouteUser,
  getUserPath,
  type UserDetail,
} from "@/lib/users/queries";
import { cn, formatDate, formatSortableDate } from "@/lib/utils";

type ActPageProps = PageProps<"/[locale]/users/[id]/acts/[act]">;

// The kind in the URL; anything else is a 404.
function getActKind(act: string): HandoverActKind {
  if (!isHandoverActKind(act)) notFound();
  return act;
}

// Also the file name "Save as PDF" suggests, e.g.
// "Equipment handover act - Aysel Huseynova - 2026-11-20".
export async function generateMetadata({
  params,
}: ActPageProps): Promise<Metadata> {
  const route = await params;
  const { title } = handoverActs[getActKind(route.act)];
  const user = await getRouteUser(route);
  return {
    title: {
      absolute: `${title} - ${user.displayName} - ${formatSortableDate(new Date())}`,
    },
  };
}

// Outside the app layout: only the paper, and a bar above it that is not
// printed. The person is read per request.
export default function HandoverActPage({ params }: ActPageProps) {
  return (
    <div className="min-h-screen bg-muted print:bg-white">
      <Suspense fallback={null}>
        <HandoverAct params={params} />
      </Suspense>
    </div>
  );
}

async function HandoverAct({ params }: Pick<ActPageProps, "params">) {
  const route = await params;
  const kind = getActKind(route.act);
  // IT staff hand equipment out and take it back.
  const itPerson = await getCurrentUser();
  if (!can(itPerson.role, "asset:edit")) notFound();

  const user = await getRouteUser(route);
  const act = handoverActs[kind];
  const items = getHandoverItems(user);

  const employeeSide = { role: "Employee", name: user.displayName };
  const itSide = { role: "IT department", name: itPerson.displayName };
  const [giver, receiver] =
    act.givenBy === "it" ? [itSide, employeeSide] : [employeeSide, itSide];

  return (
    <>
      <ActToolbar user={user} kind={kind} />

      <ActPaper>
        <ActHeader title={act.title} date={formatDate(new Date())} />

        <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-1">
          <ActDetail label="Employee" value={user.displayName} />
          <ActDetail label="Job title" value={user.jobTitle} />
          <ActDetail label="Department" value={user.department} />
          <ActDetail label="Email" value={user.email} />
        </dl>

        <p>{act.statement(user.displayName)}</p>

        <ItemTable items={items} withCondition={act.withCondition} />

        <ActSignatures giver={giver} receiver={receiver} />
      </ActPaper>
    </>
  );
}

// Back to the person, the kind of act, and printing. Not printed.
function ActToolbar({
  user,
  kind,
}: {
  user: UserDetail;
  kind: HandoverActKind;
}) {
  return (
    <div className="mx-auto flex w-[210mm] max-w-full flex-wrap items-center justify-between gap-3 py-4 print:hidden">
      <Button
        variant="ghost"
        size="sm"
        nativeButton={false}
        render={<Link href={getUserPath(user.id)} />}
      >
        <ArrowLeft aria-hidden />
        {user.displayName}
      </Button>

      <nav
        aria-label="Kind of act"
        className="flex overflow-hidden rounded-md border bg-card"
      >
        {handoverActKinds.map((option) => (
          <Link
            key={option}
            href={getHandoverActPath(user.id, option)}
            replace
            aria-current={option === kind ? "page" : undefined}
            className={cn(
              "border-r px-3 py-1.5 text-sm last:border-r-0 hover:bg-muted",
              option === kind &&
                "bg-primary/10 font-semibold text-primary hover:bg-primary/10",
            )}
          >
            {handoverActs[option].label}
          </Link>
        ))}
      </nav>

      <PrintButton />
    </div>
  );
}

function ItemTable({
  items,
  withCondition,
}: {
  items: HandoverItem[];
  withCondition: boolean;
}) {
  const headers = [
    "No.",
    "Item",
    "Model",
    "Asset tag",
    "Serial / IMEI",
    "Qty",
    ...(withCondition ? ["Condition"] : []),
  ];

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
              No equipment.
            </td>
          </tr>
        ) : (
          items.map((item, index) => (
            <tr key={item.key} className="break-inside-avoid">
              <td className={cn(actCellClassName, "w-10 tabular-nums")}>
                {index + 1}
              </td>
              <td className={actCellClassName}>{item.item}</td>
              <td className={actCellClassName}>{item.model ?? "—"}</td>
              <td className={cn(actCellClassName, "whitespace-nowrap")}>
                {item.assetTag ?? "—"}
              </td>
              <td className={actCellClassName}>
                {item.identifiers.length > 0
                  ? item.identifiers.map((line) => (
                      <div key={line} className="font-mono text-[9pt]">
                        {line}
                      </div>
                    ))
                  : "—"}
              </td>
              <td
                className={cn(actCellClassName, "w-12 text-right tabular-nums")}
              >
                {item.quantity}
              </td>
              {withCondition && <td className={cn(actCellClassName, "w-32")} />}
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
}
