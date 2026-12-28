"use client";

import { Ban, Pencil, Plus, Trash2 } from "lucide-react";
import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { CategoryIcon } from "@/components/assets/asset-icons";
import {
  AssignmentDialog,
  ChoiceField,
} from "@/components/assets/assignment-dialog";
import { getColorEdgeClassName } from "@/components/assets/status-badge";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { AssignmentErrors } from "@/lib/assets/checkout";
import {
  getEmptyLookupValues,
  LOOKUP_NAME_MAX_LENGTH,
  type LookupField,
  type LookupValues,
} from "@/lib/schemas/lookup";
import { cn } from "@/lib/utils";

type LookupDialogProps = {
  // What one row is called, e.g. "status".
  noun: string;
  fields: LookupField[];
  // The row being edited; without it the dialog adds a new one.
  values?: LookupValues;
  onSave: (values: LookupValues) => Promise<AssignmentErrors | null>;
};

// Adds or edits one row of any lookup table; the tab's fields say what it
// asks for. "New …" sits above the table, Edit at the end of each row.
export function LookupDialog({
  noun,
  fields,
  values,
  onSave,
}: LookupDialogProps) {
  const isNew = values === undefined;
  const startValues = values ?? getEmptyLookupValues(fields);
  const [current, setCurrent] = useState(startValues);
  // The row's name as saved, which its defaults go by while it is renamed.
  const savedName = typeof values?.name === "string" ? values.name : null;

  return (
    <AssignmentDialog
      triggerLabel={isNew ? `New ${noun}` : "Edit"}
      triggerIcon={isNew ? Plus : Pencil}
      triggerVariant={isNew ? "default" : "ghost"}
      title={isNew ? `New ${noun}` : `Edit ${noun}`}
      description={
        isNew
          ? "It can be chosen in forms as soon as it is saved."
          : `The change shows everywhere this ${noun} is used.`
      }
      submitLabel={isNew ? "Add" : "Save"}
      withNote={false}
      onOpen={() => setCurrent(startValues)}
      onSubmit={() => onSave(current)}
    >
      {(fieldErrors, clearFieldError) =>
        fields.map((field) => (
          <LookupFieldControl
            key={field.name}
            field={field}
            savedName={savedName}
            value={current[field.name] ?? null}
            error={fieldErrors[field.name]}
            onChange={(value) => {
              setCurrent((values) => ({ ...values, [field.name]: value }));
              clearFieldError(field.name);
            }}
          />
        ))
      }
    </AssignmentDialog>
  );
}

type FieldControlProps = {
  field: LookupField;
  savedName: string | null;
  value: string | number | null;
  error?: string;
  onChange: (value: string | number | null) => void;
};

// One field, drawn by its kind.
function LookupFieldControl({
  field,
  savedName,
  value,
  error,
  onChange,
}: FieldControlProps) {
  const id = useId();

  if (field.kind === "choice") {
    return (
      <ChoiceField
        label={field.label}
        value={typeof value === "number" ? value : null}
        onChange={onChange}
        choices={field.choices}
        placeholder={field.placeholder}
        error={error}
        description={field.description}
      />
    );
  }

  const text = typeof value === "string" ? value : null;
  // Pickers are groups of buttons: their label names the group, not an input.
  const isPicker = field.kind !== "text";

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={isPicker ? undefined : id} id={`${id}-label`}>
        {field.label}
        {field.kind === "text" && field.optional && (
          <span className="font-normal text-muted-foreground">(optional)</span>
        )}
      </FieldLabel>

      {field.kind === "text" &&
        (field.multiline ? (
          <Textarea
            id={id}
            value={text ?? ""}
            onChange={(event) => onChange(event.target.value)}
            maxLength={field.maxLength ?? LOOKUP_NAME_MAX_LENGTH}
            placeholder={field.placeholder}
            aria-invalid={error ? true : undefined}
          />
        ) : (
          <Input
            id={id}
            type={field.inputType}
            value={text ?? ""}
            onChange={(event) => onChange(event.target.value)}
            maxLength={field.maxLength ?? LOOKUP_NAME_MAX_LENGTH}
            placeholder={field.placeholder}
            aria-invalid={error ? true : undefined}
          />
        ))}

      {field.kind === "segmented" && (
        <RadioGroup
          labelId={`${id}-label`}
          className="flex w-full overflow-hidden rounded-md border"
        >
          {field.options.map((option) => (
            <Radio
              key={option.value}
              checked={text === option.value}
              onSelect={() => onChange(option.value)}
              className="flex-1 border-r px-2 py-1.5 text-sm last:border-r-0 aria-checked:bg-primary/10 aria-checked:font-semibold aria-checked:text-primary"
            >
              {option.label}
            </Radio>
          ))}
        </RadioGroup>
      )}

      {field.kind === "icons" && (
        <IconPicker
          labelId={`${id}-label`}
          options={field.options}
          value={text}
          onChange={onChange}
        />
      )}

      {field.kind === "color" && (
        <ColorPicker
          labelId={`${id}-label`}
          colors={field.colors}
          defaultColor={
            (savedName !== null && field.defaults?.[savedName]) || null
          }
          value={text ?? ""}
          invalid={Boolean(error)}
          onChange={onChange}
        />
      )}

      {error || !field.description ? (
        <FieldError>{error}</FieldError>
      ) : (
        <FieldDescription>{field.description}</FieldDescription>
      )}
    </Field>
  );
}

// A set of buttons where one is chosen, read out like radio buttons.
function RadioGroup({
  labelId,
  className,
  children,
}: {
  labelId: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="radiogroup" aria-labelledby={labelId} className={className}>
      {children}
    </div>
  );
}

function Radio({
  checked,
  onSelect,
  label,
  className,
  style,
  children,
}: {
  checked: boolean;
  onSelect: () => void;
  // For buttons that only show an icon or a color.
  label?: string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      aria-label={label}
      title={label}
      onClick={onSelect}
      className={cn(
        "cursor-pointer transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        className,
      )}
      style={style}
    >
      {children}
    </button>
  );
}

type IconOption = { value: string; label: string; group: string };

// Icons in their groups (Computers, Network, …), with "No icon" first. Each
// one says what it is on hover.
function IconPicker({
  labelId,
  options,
  value,
  onChange,
}: {
  labelId: string;
  options: readonly IconOption[];
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  const groups = new Map<string, IconOption[]>();
  for (const option of options) {
    groups.set(option.group, [...(groups.get(option.group) ?? []), option]);
  }
  const iconClassName =
    "rounded-md p-0.5 aria-checked:ring-2 aria-checked:ring-primary";

  return (
    <RadioGroup
      labelId={labelId}
      className="flex max-h-64 flex-col gap-3 overflow-y-auto rounded-md border p-2"
    >
      <Radio
        label="No icon"
        checked={value === null}
        onSelect={() => onChange(null)}
        className={cn(iconClassName, "w-fit")}
      >
        <span className="flex size-6.5 items-center justify-center rounded-md border text-muted-foreground">
          <Ban aria-hidden className="size-3.5" />
        </span>
      </Radio>
      {[...groups].map(([group, icons]) => (
        <div key={group} className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">{group}</span>
          <div className="flex flex-wrap gap-1">
            {icons.map((option) => (
              <Radio
                key={option.value}
                label={option.label}
                checked={value === option.value}
                onSelect={() => onChange(option.value)}
                className={iconClassName}
              >
                <CategoryIcon iconKey={option.value} />
              </Radio>
            ))}
          </div>
        </div>
      ))}
    </RadioGroup>
  );
}

const hexColorPattern = /^#[0-9a-f]{6}$/i;

type Swatch = { value: string; label: string; tag?: string };

function isSameColor(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

// The swatches, always as many as the quick picks: the row's default color
// first, then the color made with the picker, then quick picks to fill up.
function getSwatches(
  colors: readonly Swatch[],
  defaultColor: string | null,
  customColor: string | null,
): Swatch[] {
  const fixed: Swatch[] = [];
  if (defaultColor) {
    fixed.push({ value: defaultColor, label: "Default color", tag: "Default" });
  }
  if (customColor) {
    fixed.push({ value: customColor, label: "Your color", tag: "Custom" });
  }
  const picks = colors.filter(
    (color) => !fixed.some((swatch) => isSameColor(swatch.value, color.value)),
  );
  return [...fixed, ...picks].slice(0, colors.length);
}

// A color on its own: not the default and not a quick pick.
function asCustomColor(
  value: string,
  colors: readonly Swatch[],
  defaultColor: string | null,
): string | null {
  const isKnown =
    (defaultColor !== null && isSameColor(value, defaultColor)) ||
    colors.some((color) => isSameColor(value, color.value));
  return hexColorPattern.test(value) && !isKnown ? value : null;
}

// Swatches (the row's default first, marked, and a color made here, marked
// too), the color picker for any other color, always shown as such, and the
// color's code, which can also be typed, e.g. #2563eb.
function ColorPicker({
  labelId,
  colors,
  defaultColor,
  value,
  invalid,
  onChange,
}: {
  labelId: string;
  colors: readonly Swatch[];
  // The row's own default, e.g. green for "In stock"; null for new rows.
  defaultColor: string | null;
  value: string;
  invalid: boolean;
  onChange: (value: string) => void;
}) {
  // Stays a swatch after another one is chosen, so it can be chosen again.
  const [customColor, setCustomColor] = useState(() =>
    asCustomColor(value, colors, defaultColor),
  );
  const change = (next: string) => {
    const custom = asCustomColor(next, colors, defaultColor);
    if (custom) setCustomColor(custom);
    onChange(next);
  };
  const swatches = getSwatches(colors, defaultColor, customColor);
  const swatchClassName =
    "size-6 rounded-md outline-offset-2 aria-checked:outline-2 aria-checked:outline-foreground";

  return (
    <div className="flex flex-wrap items-start gap-2">
      <RadioGroup
        labelId={labelId}
        className="flex flex-wrap items-start gap-2"
      >
        {swatches.map((swatch) => (
          <SwatchTag key={swatch.value} tag={swatch.tag}>
            <Radio
              label={swatch.label}
              checked={isSameColor(swatch.value, value)}
              onSelect={() => change(swatch.value)}
              className={cn(
                swatchClassName,
                getColorEdgeClassName(swatch.value),
              )}
              style={{ backgroundColor: swatch.value }}
            />
          </SwatchTag>
        ))}
      </RadioGroup>
      {/* Any other color, from the browser's color picker; always the
          rainbow, so it reads as "pick your own". */}
      <SwatchTag tag="RGB">
        <label
          title="Pick any color"
          className="relative block size-6 cursor-pointer rounded-md bg-[conic-gradient(red,yellow,lime,aqua,blue,magenta,red)] focus-within:ring-2 focus-within:ring-ring"
        >
          <input
            type="color"
            aria-label="Pick any color"
            value={
              hexColorPattern.test(value) ? value.toLowerCase() : "#000000"
            }
            onChange={(event) => change(event.target.value)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
      </SwatchTag>
      <Input
        aria-label="Color code"
        value={value}
        onChange={(event) => change(event.target.value.trim())}
        maxLength={7}
        placeholder="#2563eb"
        aria-invalid={invalid || undefined}
        className="w-28 font-mono"
      />
    </div>
  );
}

// A swatch with a small word under it, e.g. "Default"; untagged ones keep
// the same top line.
function SwatchTag({ tag, children }: { tag?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1">
      {children}
      {tag && (
        <span className="text-[10px] leading-none text-muted-foreground">
          {tag}
        </span>
      )}
    </div>
  );
}

type DeleteLookupDialogProps = {
  // What one row is called, e.g. "status".
  noun: string;
  name: string;
  // e.g. "12 assets"; set when the row is in use and cannot be deleted.
  usedBy?: string;
  onDelete: () => Promise<AssignmentErrors | null>;
};

// Deletes a row nothing uses, after asking. A row in use only says why it
// cannot go: it can still be renamed.
export function DeleteLookupDialog({
  noun,
  name,
  usedBy,
  onDelete,
}: DeleteLookupDialogProps) {
  const dialog = (
    <AssignmentDialog
      triggerLabel="Delete"
      triggerIcon={Trash2}
      triggerVariant="ghost"
      disabled={usedBy !== undefined}
      title={`Delete ${noun}`}
      description={`“${name}” is not used anywhere. Deleting it cannot be undone.`}
      submitLabel="Delete"
      submitVariant="destructive"
      withNote={false}
      onSubmit={onDelete}
    />
  );

  // A disabled button shows no hover label, so the reason sits on a wrapper.
  return usedBy === undefined ? (
    dialog
  ) : (
    <span
      title={`Used by ${usedBy}, so it cannot be deleted. Rename it instead.`}
      className="inline-flex cursor-not-allowed"
    >
      {dialog}
    </span>
  );
}
