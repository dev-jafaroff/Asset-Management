"use client";

import { Trash2 } from "lucide-react";
import { AssignmentDialog } from "@/components/assets/assignment-dialog";
import type { AssignmentErrors } from "@/lib/assets/checkout";
import { formatCount } from "@/lib/utils";

type DeleteItemDialogProps = {
  itemName: string;
  // How many of each go with it, so the dialog says what is lost.
  purchases: number;
  disposals: number;
  // Opens the list once it is deleted; returns the errors otherwise.
  onSubmit: () => Promise<AssignmentErrors>;
};

// Deletes an item entered by mistake, e.g. a test, with everything recorded
// on it. Goods really gone are disposed of instead, which keeps the record.
export function DeleteItemDialog({
  itemName,
  purchases,
  disposals,
  onSubmit,
}: DeleteItemDialogProps) {
  const records = [
    purchases > 0 && formatCount(purchases, "purchase"),
    disposals > 0 && formatCount(disposals, "disposal"),
    "its history",
  ].filter((part): part is string => Boolean(part));
  const lost = new Intl.ListFormat("en", { type: "conjunction" }).format(
    records,
  );

  return (
    <AssignmentDialog
      triggerLabel="Delete"
      triggerIcon={Trash2}
      title={`Delete ${itemName}?`}
      description={
        <>
          It is removed for good, with {lost}. Only for an item entered by
          mistake: for goods broken, lost or stolen, use Dispose, which keeps
          the record.
        </>
      }
      submitLabel="Delete"
      submitVariant="destructive"
      withNote={false}
      onSubmit={() => onSubmit()}
    />
  );
}
