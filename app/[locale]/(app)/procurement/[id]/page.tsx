import {
  Package,
  PackagePlus,
  PackageX,
  Pencil,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import {
  submitProcurementDisposal,
  submitProcurementItemDelete,
  submitProcurementPurchase,
} from "@/app/[locale]/(app)/procurement/actions";
import {
  HistoryCard,
  HistoryFallback,
  PersonLink,
  TimelineItem,
} from "@/components/assets/asset-history";
import { PageHeader } from "@/components/layout/page-header";
import { DeleteItemDialog } from "@/components/procurement/delete-item-dialog";
import { DisposalDialog } from "@/components/procurement/disposal-dialog";
import { PurchaseDialog } from "@/components/procurement/purchase-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getCurrentUser } from "@/lib/current-user";
import { can } from "@/lib/permissions";
import {
  getRouteProcurementItem,
  listItemHistory,
  type ItemHistoryEntry,
  type ItemStock,
  type ProcurementItemDetail,
} from "@/lib/procurement/item-detail";
import {
  getEditProcurementItemPath,
  getProcurementItemFormOptions,
  PROCUREMENT_PATH,
} from "@/lib/procurement/queries";
import { disposalReasonLabels } from "@/lib/schemas/procurement";
import { formatDate } from "@/lib/utils";

type ItemPageProps = PageProps<"/[locale]/procurement/[id]">;

const NONE = "—";

export async function generateMetadata({
  params,
}: ItemPageProps): Promise<Metadata> {
  const item = await getRouteProcurementItem(await params);
  return { title: item.name };
}

// The item is read per request, so it streams in after the layout.
export default function ProcurementItemPage({ params }: ItemPageProps) {
  return (
    <div className="max-w-screen-2xl">
      <Suspense fallback={<ItemPageFallback />}>
        <ItemPageContent params={params} />
      </Suspense>
    </div>
  );
}

const pageGrid = "grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]";

function ItemPageFallback() {
  return (
    <div aria-busy className="flex flex-col gap-6">
      <div className="space-y-2">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-6 w-56" />
      </div>
      <div className={pageGrid}>
        <Skeleton className="h-96 rounded-xl" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
      <span className="sr-only">Loading item…</span>
    </div>
  );
}

async function ItemPageContent({ params }: Pick<ItemPageProps, "params">) {
  // Procurement staff and admins, like the list.
  const viewer = await getCurrentUser();
  if (!can(viewer.role, "procurement:edit")) notFound();
  const item = await getRouteProcurementItem(await params);
  const { suppliers } = await getProcurementItemFormOptions();

  return (
    <>
      <PageHeader
        title={item.name}
        description={`${item.category.name} · ${item.company.name}`}
        breadcrumbs={[
          { label: "Items", href: PROCUREMENT_PATH },
          { label: item.name },
        ]}
        badges={
          item.stock.inUse === 0 && <Badge variant="outline">None left</Badge>
        }
        actions={
          <>
            <DeleteItemDialog
              itemName={item.name}
              purchases={item.purchases.length}
              disposals={item.disposals.length}
              onSubmit={submitProcurementItemDelete.bind(null, item.id)}
            />
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href={getEditProcurementItemPath(item.id)} />}
            >
              <Pencil aria-hidden />
              Edit
            </Button>
          </>
        }
      />

      <div className={pageGrid}>
        <div className="flex flex-col gap-4">
          <StockTiles stock={item.stock} />
          <DetailsCard item={item} />
          <PurchasesCard
            item={item}
            action={
              <PurchaseDialog
                itemName={item.name}
                suppliers={suppliers}
                onSubmit={submitProcurementPurchase.bind(null, item.id)}
              />
            }
          />
          <DisposalsCard
            item={item}
            action={
              <DisposalDialog
                itemName={item.name}
                inUse={item.stock.inUse}
                onSubmit={submitProcurementDisposal.bind(null, item.id)}
              />
            }
          />
        </div>
        {/* A long history must not hold back the cards. */}
        <Suspense fallback={<HistoryFallback />}>
          <ItemHistory itemId={item.id} />
        </Suspense>
      </div>
    </>
  );
}

// ─── Stock and details ───────────────────────────────────────────────────────

function StockTiles({ stock }: { stock: ItemStock }) {
  const tiles = [
    { label: "Bought", value: stock.bought },
    { label: "Disposed", value: stock.disposed },
    { label: "In use", value: stock.inUse },
  ];

  return (
    <dl className="grid grid-cols-3 gap-3">
      {tiles.map((tile) => (
        <div
          key={tile.label}
          className="flex flex-col gap-1 rounded-xl border bg-card p-4"
        >
          <dt className="text-sm text-muted-foreground">{tile.label}</dt>
          <dd className="text-2xl font-semibold tabular-nums">{tile.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function DetailsCard({ item }: { item: ProcurementItemDetail }) {
  const details = [
    { label: "Category", value: item.category.name },
    { label: "Company", value: item.company.name },
    { label: "Location", value: item.location?.name ?? NONE },
    { label: "Note", value: item.note ?? NONE },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Details</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {details.map((detail) => (
            <div key={detail.label} className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">{detail.label}</dt>
              <dd className="whitespace-pre-wrap">{detail.value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

// ─── Purchases and disposals ─────────────────────────────────────────────────

type ListCardProps = { item: ProcurementItemDetail; action: ReactNode };

// Every batch, newest first.
function PurchasesCard({ item, action }: ListCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Purchases</CardTitle>
        <CardAction>{action}</CardAction>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Purchased</TableHead>
              <TableHead className="text-right">Quantity</TableHead>
              <TableHead className="text-right">Unit price</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>Warranty until</TableHead>
              <TableHead>Note</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {item.purchases.map((purchase) => (
              <TableRow key={purchase.id}>
                <TableCell className="whitespace-nowrap">
                  {formatDate(purchase.purchasedOn)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {purchase.quantity}
                </TableCell>
                <TableCell className="text-right whitespace-nowrap tabular-nums">
                  {purchase.price ?? NONE}
                </TableCell>
                <TableCell className="text-right whitespace-nowrap tabular-nums">
                  {purchase.total ?? NONE}
                </TableCell>
                <TableCell>{purchase.supplier?.name ?? NONE}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {purchase.warrantyEnd
                    ? formatDate(purchase.warrantyEnd)
                    : NONE}
                </TableCell>
                <TableCell
                  className="max-w-64 truncate"
                  title={purchase.note ?? undefined}
                >
                  {purchase.note ?? NONE}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

// What left the stock, newest first.
function DisposalsCard({ item, action }: ListCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Disposals</CardTitle>
        <CardAction>{action}</CardAction>
      </CardHeader>
      <CardContent>
        {item.disposals.length === 0 ? (
          <p className="text-muted-foreground">Nothing disposed of yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Quantity</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Note</TableHead>
                <TableHead>By</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {item.disposals.map((disposal) => (
                <TableRow key={disposal.id}>
                  <TableCell className="whitespace-nowrap">
                    {formatDate(disposal.disposedOn)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {disposal.quantity}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {disposalReasonLabels[disposal.reason]}
                    </Badge>
                  </TableCell>
                  <TableCell
                    className="max-w-64 truncate"
                    title={disposal.note ?? undefined}
                  >
                    {disposal.note ?? NONE}
                  </TableCell>
                  <TableCell>
                    {disposal.actor ? (
                      <PersonLink person={disposal.actor} />
                    ) : (
                      NONE
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

// ─── History ─────────────────────────────────────────────────────────────────

type TimelineEntry = {
  icon: LucideIcon;
  tone?: string;
  title: ReactNode;
};

// What each kind of entry shows, e.g. "Bought 30 on 1 May 2021".
function getTimelineEntry(entry: ItemHistoryEntry): TimelineEntry {
  switch (entry.kind) {
    case "created":
      return {
        icon: PackagePlus,
        tone: "bg-primary/10 text-primary",
        title: <span className="font-medium">Created</span>,
      };
    case "updated":
      return {
        icon: Pencil,
        title: <span className="font-medium">Updated</span>,
      };
    case "purchase":
      return {
        icon: Package,
        tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
        title: (
          <>
            <span className="font-medium">Bought {entry.quantity}</span> on{" "}
            {entry.purchasedOn}
            {entry.price && <> at {entry.price} each</>}
            {entry.supplier && <> from {entry.supplier}</>}
          </>
        ),
      };
    case "disposal":
      return {
        icon: PackageX,
        tone: "bg-destructive/10 text-destructive",
        title: (
          <>
            <span className="font-medium">Disposed of {entry.quantity}</span> on{" "}
            {entry.disposedOn} ·{" "}
            {disposalReasonLabels[entry.reason].toLowerCase()}
          </>
        ),
      };
  }
}

// Edits, purchases and disposals, newest first.
async function ItemHistory({ itemId }: { itemId: number }) {
  const entries = await listItemHistory(itemId);

  return (
    <HistoryCard count={entries.length}>
      <ol>
        {entries.map((entry, index) => (
          <TimelineItem
            key={entry.key}
            {...getTimelineEntry(entry)}
            actor={entry.actor}
            date={entry.date}
            changes={entry.kind === "updated" ? entry.changes : undefined}
            note={entry.note}
            isLast={index === entries.length - 1}
          />
        ))}
      </ol>
    </HistoryCard>
  );
}
