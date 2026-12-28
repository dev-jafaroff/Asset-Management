"use client";

import { PackageMinus } from "lucide-react";
import { useId, useState } from "react";
import {
  AssignmentDialog,
  InputField,
  QuantityField,
  type AssignmentSubmit,
} from "@/components/assets/assignment-dialog";
import { KeySelect } from "@/components/shared/choice-select";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import type { DisposalReason } from "@/lib/generated/prisma/enums";
import {
  disposalReasonOptions,
  type ProcurementDisposalValues,
} from "@/lib/schemas/procurement";
import { formatSortableDate } from "@/lib/utils";

type DisposalDialogProps = {
  itemName: string;
  // How many are left; nothing to dispose of at 0.
  inUse: number;
  onSubmit: AssignmentSubmit<ProcurementDisposalValues>;
};

// Takes some of an item out of use for good: broken, lost, stolen or other.
export function DisposalDialog({
  itemName,
  inUse,
  onSubmit,
}: DisposalDialogProps) {
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState<DisposalReason | null>(null);
  const [disposedOn, setDisposedOn] = useState("");
  const reasonId = useId();

  return (
    <AssignmentDialog
      triggerLabel="Dispose"
      triggerIcon={PackageMinus}
      disabled={inUse === 0}
      title={`Dispose of ${itemName}`}
      description={`${inUse} in use. Disposed items leave the stock for good.`}
      submitLabel="Dispose"
      submitVariant="destructive"
      notePlaceholder="Optional, e.g. broken legs, sent to the dump"
      noteDescription="Shown in the item history."
      onOpen={() => {
        setQuantity("1");
        setReason(null);
        // Today, in the office time zone.
        setDisposedOn(formatSortableDate(new Date()));
      }}
      onSubmit={(note) => onSubmit({ quantity, reason, disposedOn, note })}
    >
      {(fieldErrors, clearFieldError) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <QuantityField
            label="Quantity"
            value={quantity}
            onChange={(value) => {
              setQuantity(value);
              clearFieldError("quantity");
            }}
            max={inUse}
            error={fieldErrors.quantity}
          />
          <Field data-invalid={fieldErrors.reason ? true : undefined}>
            <FieldLabel htmlFor={reasonId}>Reason</FieldLabel>
            <KeySelect
              id={reasonId}
              value={reason}
              onChange={(value) => {
                setReason(value);
                clearFieldError("reason");
              }}
              options={disposalReasonOptions}
              placeholder="Choose a reason"
              invalid={Boolean(fieldErrors.reason)}
            />
            <FieldError>{fieldErrors.reason}</FieldError>
          </Field>
          <InputField
            label="Date"
            type="date"
            value={disposedOn}
            onChange={(value) => {
              setDisposedOn(value);
              clearFieldError("disposedOn");
            }}
            error={fieldErrors.disposedOn}
          />
        </div>
      )}
    </AssignmentDialog>
  );
}
