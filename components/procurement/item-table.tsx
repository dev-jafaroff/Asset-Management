import Link from "next/link";
import { ListTable } from "@/components/shared/list-layout";
import { Badge } from "@/components/ui/badge";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatPrice,
  getProcurementItemPath,
  type ProcurementItemListItem,
} from "@/lib/procurement/queries";
import { cn, formatDate } from "@/lib/utils";

const NONE = "—";

function formatDay(date: Date | null): string {
  return date ? formatDate(date) : NONE;
}

// Procurement items, one stock each, with the latest purchase; the name
// opens the item.
export function ItemTable({ items }: { items: ProcurementItemListItem[] }) {
  const now = new Date();
  return (
    <ListTable>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Category</TableHead>
          <TableHead>Company</TableHead>
          <TableHead>Location</TableHead>
          <TableHead className="text-right">Quantity</TableHead>
          <TableHead className="text-right">Last price</TableHead>
          <TableHead>Last purchased</TableHead>
          <TableHead>Supplier</TableHead>
          <TableHead>Warranty until</TableHead>
          <TableHead>Last disposed</TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        {items.map((item) => (
          <TableRow key={item.id}>
            <TableCell>
              <Link
                href={getProcurementItemPath(item.id)}
                className="font-medium text-primary hover:underline"
              >
                {item.name}
              </Link>
            </TableCell>
            <TableCell>{item.category}</TableCell>
            <TableCell>{item.company}</TableCell>
            <TableCell>{item.location ?? NONE}</TableCell>
            <TableCell className="text-right tabular-nums">
              {item.quantity > 0 ? (
                item.quantity
              ) : (
                <Badge variant="outline">None left</Badge>
              )}
            </TableCell>
            <TableCell className="text-right whitespace-nowrap tabular-nums">
              {formatPrice(item.unitPrice, item.currency) ?? NONE}
            </TableCell>
            <TableCell className="whitespace-nowrap">
              {formatDay(item.purchasedOn)}
            </TableCell>
            <TableCell>{item.supplier ?? NONE}</TableCell>
            <TableCell
              className={cn(
                "whitespace-nowrap",
                item.warrantyEnd !== null &&
                  item.warrantyEnd < now &&
                  "text-muted-foreground",
              )}
            >
              {formatDay(item.warrantyEnd)}
            </TableCell>
            <TableCell className="whitespace-nowrap">
              {formatDay(item.disposedOn)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </ListTable>
  );
}
