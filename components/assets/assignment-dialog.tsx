"use client";

import type { LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  useId,
  useState,
  useTransition,
  type ComponentProps,
  type ReactNode,
} from "react";
import { ChoiceSelect, type Choice } from "@/components/shared/choice-select";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { AssignmentErrors } from "@/lib/assets/checkout";
import { ASSET_EVENT_NOTE_MAX_LENGTH } from "@/lib/schemas/asset";

// Saves a dialog; returns the errors, or null when done (it then closes).
// The same shape serves one asset on its page and a selection in a list.
export type AssignmentSubmit<Values> = (
  values: Values,
) => Promise<AssignmentErrors | null>;

type AssignmentDialogProps = {
  triggerLabel: string;
  triggerIcon: LucideIcon;
  // "default" for the main action of a page, e.g. "Add category".
  triggerVariant?: "default" | "outline" | "ghost";
  // e.g. while the selection cannot be checked out as one.
  disabled?: boolean;
  title: string;
  description: ReactNode;
  submitLabel: string;
  // "destructive" when the dialog removes something, e.g. Delete.
  submitVariant?: "default" | "destructive";
  // Accessory handouts keep no note, so their dialogs leave it out.
  withNote?: boolean;
  notePlaceholder?: string;
  // Under the note, e.g. where it is shown.
  noteDescription?: string;
  // Called as the dialog opens, so it starts from fresh values.
  onOpen?: () => void;
  onSubmit: (note: string) => Promise<AssignmentErrors | null>;
  // The dialog's own fields, above the note; none when it only confirms.
  // They get their errors by name, and clear one as soon as its value changes.
  children?: (
    fieldErrors: Record<string, string>,
    clearFieldError: (field: string) => void,
  ) => ReactNode;
};

// Checkout, checkin and status dialogs: their fields, an optional note for
// the history, and Cancel / submit.
export function AssignmentDialog({
  triggerLabel,
  triggerIcon: TriggerIcon,
  triggerVariant = "outline",
  disabled,
  title,
  description,
  submitLabel,
  submitVariant = "default",
  withNote = true,
  notePlaceholder,
  noteDescription,
  onOpen,
  onSubmit,
  children,
}: AssignmentDialogProps) {
  const t = useTranslations("Common");
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<AssignmentErrors>({});
  const [isSaving, startSaving] = useTransition();
  const noteId = useId();

  function handleOpenChange(next: boolean) {
    if (next) {
      setNote("");
      setErrors({});
      onOpen?.();
    }
    setOpen(next);
  }

  function save() {
    startSaving(async () => {
      const result = await onSubmit(note);
      if (result) setErrors(result);
      else setOpen(false);
    });
  }

  function clearFieldError(field: string) {
    setErrors((current) => {
      if (!current.fields?.[field]) return current;
      const fields = Object.fromEntries(
        Object.entries(current.fields).filter(([name]) => name !== field),
      );
      return { ...current, fields };
    });
  }

  const noteError = errors.fields?.note;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        disabled={disabled}
        render={<Button variant={triggerVariant} size="sm" />}
      >
        <TriggerIcon aria-hidden />
        {triggerLabel}
      </DialogTrigger>
      <DialogContent>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
          noValidate
          className="grid gap-4"
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>

          {children?.(errors.fields ?? {}, clearFieldError)}

          {withNote && (
            <Field data-invalid={noteError ? true : undefined}>
              <FieldLabel htmlFor={noteId}>{t("note")}</FieldLabel>
              <Textarea
                id={noteId}
                value={note}
                onChange={(event) => {
                  setNote(event.target.value);
                  clearFieldError("note");
                }}
                maxLength={ASSET_EVENT_NOTE_MAX_LENGTH}
                placeholder={notePlaceholder ?? t("notePlaceholder")}
                aria-invalid={noteError ? true : undefined}
              />
              {noteError ? (
                <FieldError>{noteError}</FieldError>
              ) : (
                <FieldDescription>
                  {noteDescription ?? t("noteHint")}
                </FieldDescription>
              )}
            </Field>
          )}

          {errors.message && (
            <p role="alert" className="text-sm text-destructive">
              {errors.message}
            </p>
          )}

          <DialogFooter>
            <DialogClose render={<Button variant="ghost" />}>
              {t("cancel")}
            </DialogClose>
            <Button type="submit" variant={submitVariant} disabled={isSaving}>
              {isSaving ? t("saving") : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type ChoiceFieldProps = {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  choices: Choice[];
  placeholder: string;
  searchable?: boolean;
  // Optional lists can be emptied again.
  clearable?: boolean;
  error?: string;
  // Shown under the list while there is no error.
  description?: ReactNode;
};

// One list in a dialog (holder, status), with its label and error.
export function ChoiceField({
  label,
  error,
  description,
  ...select
}: ChoiceFieldProps) {
  const id = useId();

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <ChoiceSelect id={id} invalid={Boolean(error)} {...select} />
      {error || !description ? (
        <FieldError>{error}</FieldError>
      ) : (
        <FieldDescription>{description}</FieldDescription>
      )}
    </Field>
  );
}

type QuantityFieldProps = {
  label: string;
  // As typed, e.g. "2"; the schema turns it into a number.
  value: string;
  onChange: (value: string) => void;
  max: number;
  error?: string;
  description?: ReactNode;
};

// How many, for accessories handed out or taken back.
export function QuantityField({
  label,
  value,
  onChange,
  max,
  error,
  description,
}: QuantityFieldProps) {
  const id = useId();

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        step={1}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        className="w-28"
      />
      {error || !description ? (
        <FieldError>{error}</FieldError>
      ) : (
        <FieldDescription>{description}</FieldDescription>
      )}
    </Field>
  );
}

type InputFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  description?: ReactNode;
} & Pick<
  ComponentProps<"input">,
  "type" | "inputMode" | "placeholder" | "maxLength" | "className"
>;

// One text, date or amount input in a dialog, with its label and error.
export function InputField({
  label,
  value,
  onChange,
  error,
  description,
  ...input
}: InputFieldProps) {
  const id = useId();

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        {...input}
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
      />
      {error || !description ? (
        <FieldError>{error}</FieldError>
      ) : (
        <FieldDescription>{description}</FieldDescription>
      )}
    </Field>
  );
}
