"use client";

import { Plus } from "lucide-react";
import { useId, useState } from "react";
import {
  AssignmentDialog,
  ChoiceField,
  InputField,
  QuantityField,
  type AssignmentSubmit,
} from "@/components/assets/assignment-dialog";
import { KeySelect, type Choice } from "@/components/shared/choice-select";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import type { Currency } from "@/lib/generated/prisma/enums";
import {
  currencyOptions,
  PROCUREMENT_QUANTITY_MAX,
  type ProcurementPurchaseValues,
} from "@/lib/schemas/procurement";

type PurchaseDialogProps = {
  itemName: string;
  suppliers: Choice[];
  onSubmit: AssignmentSubmit<ProcurementPurchaseValues>;
};

const emptyPurchase: Omit<ProcurementPurchaseValues, "note"> = {
  quantity: "",
  unitPrice: "",
  currency: "AZN",
  purchasedOn: "",
  warrantyEnd: "",
  supplierId: null,
};

// Another batch of an item: it adds to the same stock, with its own price,
// date, supplier and warranty.
export function PurchaseDialog({
  itemName,
  suppliers,
  onSubmit,
}: PurchaseDialogProps) {
  const [values, setValues] = useState(emptyPurchase);
  const currencyId = useId();

  return (
    <AssignmentDialog
      triggerLabel="Add purchase"
      triggerIcon={Plus}
      title={`Add a purchase of ${itemName}`}
      description="The quantity is added to the stock."
      submitLabel="Add purchase"
      notePlaceholder="Optional, e.g. invoice number"
      noteDescription="Shown in the item history."
      onOpen={() => setValues(emptyPurchase)}
      onSubmit={(note) => onSubmit({ ...values, note })}
    >
      {(fieldErrors, clearFieldError) => {
        // Sets one value and clears its error.
        function set<Key extends keyof typeof values>(
          key: Key,
          value: (typeof values)[Key],
        ) {
          setValues((current) => ({ ...current, [key]: value }));
          clearFieldError(key);
        }

        return (
          <div className="grid gap-4 sm:grid-cols-2">
            <QuantityField
              label="Quantity"
              value={values.quantity}
              onChange={(value) => set("quantity", value)}
              max={PROCUREMENT_QUANTITY_MAX}
              error={fieldErrors.quantity}
            />
            <InputField
              label="Purchase date"
              type="date"
              value={values.purchasedOn}
              onChange={(value) => set("purchasedOn", value)}
              error={fieldErrors.purchasedOn}
            />
            <InputField
              label="Unit price"
              inputMode="decimal"
              placeholder="0.00"
              value={values.unitPrice}
              onChange={(value) => set("unitPrice", value)}
              error={fieldErrors.unitPrice}
              description="Per piece; optional."
            />
            <Field data-invalid={fieldErrors.currency ? true : undefined}>
              <FieldLabel htmlFor={currencyId}>Currency</FieldLabel>
              <KeySelect
                id={currencyId}
                value={values.currency}
                onChange={(value: Currency | null) => set("currency", value)}
                options={currencyOptions}
                placeholder="Choose a currency"
                invalid={Boolean(fieldErrors.currency)}
              />
              <FieldError>{fieldErrors.currency}</FieldError>
            </Field>
            <InputField
              label="Warranty until"
              type="date"
              value={values.warrantyEnd}
              onChange={(value) => set("warrantyEnd", value)}
              error={fieldErrors.warrantyEnd}
            />
            <ChoiceField
              label="Supplier"
              value={values.supplierId}
              onChange={(id) => set("supplierId", id)}
              choices={suppliers}
              placeholder="No supplier"
              searchable
              clearable
              error={fieldErrors.supplierId}
            />
          </div>
        );
      }}
    </AssignmentDialog>
  );
}
