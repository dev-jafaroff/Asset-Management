"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition, type ComponentProps } from "react";
import {
  Controller,
  useForm,
  type Control,
  type FieldPath,
  type Resolver,
} from "react-hook-form";
import { FieldShell } from "@/components/assets/asset-form";
import {
  ChoiceSelect,
  KeySelect,
  type Choice,
} from "@/components/shared/choice-select";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { AssignmentErrors } from "@/lib/assets/checkout";
import {
  currencyOptions,
  newProcurementItemSchema,
  PROCUREMENT_NAME_MAX_LENGTH,
  PROCUREMENT_NOTE_MAX_LENGTH,
  PROCUREMENT_QUANTITY_MAX,
  procurementItemEditFormSchema,
  type NewProcurementItemValues,
  type ProcurementItemValues,
} from "@/lib/schemas/procurement";
import {
  validationErrorMap,
  type ValidationTranslator,
} from "@/lib/schemas/validation";

type FormValues = NewProcurementItemValues;

const formFields = [
  "name",
  "categoryId",
  "companyId",
  "locationId",
  "note",
  "quantity",
  "purchasedOn",
  "unitPrice",
  "currency",
  "warrantyEnd",
  "supplierId",
  "purchaseNote",
] as const satisfies readonly FieldPath<FormValues>[];

type FormField = (typeof formFields)[number];

// The first purchase starts empty; prices are mostly in manats.
const emptyPurchase = {
  quantity: "",
  purchasedOn: "",
  unitPrice: "",
  currency: "AZN",
  warrantyEnd: "",
  supplierId: null,
  purchaseNote: "",
} as const satisfies Omit<FormValues, keyof ProcurementItemValues>;

type ItemFormMode = "new" | "edit";

// Only a new item asks for its first purchase; an edit checks the item
// alone. Raw: the form keeps what was typed, and the server parses it.
function getFormResolver(
  mode: ItemFormMode,
  t: ValidationTranslator,
): Resolver<FormValues> {
  const options = { error: validationErrorMap(t) };
  return mode === "new"
    ? zodResolver(newProcurementItemSchema, options, { raw: true })
    : zodResolver(procurementItemEditFormSchema, options, { raw: true });
}

type ItemFormProps = {
  mode: ItemFormMode;
  categories: Choice[];
  companies: Choice[];
  locations: Choice[];
  suppliers: Choice[];
  defaultValues: ProcurementItemValues;
  // Saves the form; returns the errors when it cannot be saved.
  action: (values: FormValues) => Promise<AssignmentErrors>;
  submitLabel: string;
  cancelHref: string;
};

// A new procurement item with its first purchase, or the edit of one. Later
// purchases are added on the item's page, so every batch of one product
// stays in one stock.
export function ItemForm({
  mode,
  categories,
  companies,
  locations,
  suppliers,
  defaultValues,
  action,
  submitLabel,
  cancelHref,
}: ItemFormProps) {
  const tValidation = useTranslations("Validation");
  const form = useForm<FormValues>({
    resolver: getFormResolver(mode, tValidation),
    defaultValues: { ...emptyPurchase, ...defaultValues },
    // Check a field once it is left, then again on every change.
    mode: "onTouched",
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();

  function save() {
    setFormError(null);
    startSaving(async () => {
      const errors = await action(form.getValues());
      setFormError(errors.message ?? null);
      // Server errors go under their fields; the first one gets the focus.
      const failed = formFields.filter((field) => errors.fields?.[field]);
      failed.forEach((field, index) => {
        form.setError(
          field,
          { type: "server", message: errors.fields?.[field] },
          { shouldFocus: index === 0 },
        );
      });
    });
  }

  const { control } = form;

  return (
    <form
      onSubmit={form.handleSubmit(save)}
      noValidate
      className="flex max-w-3xl flex-col gap-4"
    >
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <TextField
            control={control}
            name="name"
            label="Name"
            required
            wide
            maxLength={PROCUREMENT_NAME_MAX_LENGTH}
            placeholder="e.g. Office chair"
            description="One stock per company: later purchases are added to it."
          />
          <ChoiceField
            control={control}
            name="categoryId"
            label="Category"
            required
            choices={categories}
            placeholder="Choose a category"
          />
          <ChoiceField
            control={control}
            name="companyId"
            label="Company"
            required
            choices={companies}
            placeholder="Choose a company"
          />
          <ChoiceField
            control={control}
            name="locationId"
            label="Location"
            choices={locations}
            placeholder="No location"
            clearable
          />
          <NoteField
            control={control}
            name="note"
            placeholder="Optional, e.g. color or model"
          />
        </CardContent>
      </Card>

      {mode === "new" && (
        <Card>
          <CardHeader>
            <CardTitle>First purchase</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <TextField
              control={control}
              name="quantity"
              label="Quantity"
              required
              type="number"
              inputMode="numeric"
              min={1}
              max={PROCUREMENT_QUANTITY_MAX}
              className="w-32"
            />
            <TextField
              control={control}
              name="purchasedOn"
              label="Purchase date"
              required
              type="date"
              className="w-44"
              description="For stock from before AMS, the best date you know."
            />
            <TextField
              control={control}
              name="unitPrice"
              label="Unit price"
              inputMode="decimal"
              placeholder="0.00"
              className="w-44"
              description="Per piece; leave it empty when nobody knows it."
            />
            <CurrencyField control={control} />
            <TextField
              control={control}
              name="warrantyEnd"
              label="Warranty until"
              type="date"
              className="w-44"
            />
            <ChoiceField
              control={control}
              name="supplierId"
              label="Supplier"
              choices={suppliers}
              placeholder="No supplier"
              clearable
              searchable
            />
            <NoteField
              control={control}
              name="purchaseNote"
              placeholder="Optional, e.g. invoice number"
            />
          </CardContent>
        </Card>
      )}

      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}
      <div className="flex items-center gap-2">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving…" : submitLabel}
        </Button>
        <Button
          variant="ghost"
          nativeButton={false}
          render={<Link href={cancelHref} />}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

// ─── Fields ──────────────────────────────────────────────────────────────────

type FieldProps<Name extends FormField> = {
  control: Control<FormValues>;
  name: Name;
};

type TextFieldName =
  "name" | "quantity" | "purchasedOn" | "unitPrice" | "warrantyEnd";

function TextField({
  control,
  name,
  label,
  required = false,
  wide,
  description,
  ...inputProps
}: FieldProps<TextFieldName> & {
  label: string;
  required?: boolean;
  wide?: boolean;
  description?: string;
} & Pick<
    ComponentProps<"input">,
    | "type"
    | "inputMode"
    | "min"
    | "max"
    | "maxLength"
    | "placeholder"
    | "className"
  >) {
  const id = useId();
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <FieldShell
          id={id}
          label={label}
          required={required}
          description={description}
          error={fieldState.error?.message}
          wide={wide}
        >
          <Input
            {...field}
            {...inputProps}
            id={id}
            aria-invalid={fieldState.invalid || undefined}
          />
        </FieldShell>
      )}
    />
  );
}

function ChoiceField({
  control,
  name,
  label,
  required = false,
  ...selectProps
}: FieldProps<"categoryId" | "companyId" | "locationId" | "supplierId"> & {
  label: string;
  required?: boolean;
  choices: Choice[];
  placeholder: string;
  clearable?: boolean;
  searchable?: boolean;
}) {
  const id = useId();
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <FieldShell
          id={id}
          label={label}
          required={required}
          error={fieldState.error?.message}
        >
          <ChoiceSelect
            {...selectProps}
            id={id}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            inputRef={field.ref}
            invalid={fieldState.invalid}
          />
        </FieldShell>
      )}
    />
  );
}

function NoteField({
  control,
  name,
  placeholder,
}: FieldProps<"note" | "purchaseNote"> & { placeholder: string }) {
  const id = useId();
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <FieldShell
          id={id}
          label="Note"
          required={false}
          error={fieldState.error?.message}
          wide
        >
          <Textarea
            {...field}
            id={id}
            maxLength={PROCUREMENT_NOTE_MAX_LENGTH}
            placeholder={placeholder}
            aria-invalid={fieldState.invalid || undefined}
          />
        </FieldShell>
      )}
    />
  );
}

// The price's currency; asked for only when there is a price.
function CurrencyField({ control }: Omit<FieldProps<"currency">, "name">) {
  const id = useId();
  return (
    <Controller
      name="currency"
      control={control}
      render={({ field, fieldState }) => (
        <FieldShell
          id={id}
          label="Currency"
          required={false}
          error={fieldState.error?.message}
        >
          <KeySelect
            id={id}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            inputRef={field.ref}
            options={currencyOptions}
            placeholder="Choose a currency"
            invalid={fieldState.invalid}
            className="w-44"
          />
        </FieldShell>
      )}
    />
  );
}
