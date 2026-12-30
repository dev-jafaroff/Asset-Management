"use client";

import { LogIn } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  AssignmentDialog,
  ChoiceField,
  type AssignmentSubmit,
} from "@/components/assets/assignment-dialog";
import type { Choice } from "@/components/shared/choice-select";
import type { CheckinValues } from "@/lib/schemas/asset";

type CheckinDialogProps = {
  // e.g. "Check in all" on a person's page; "Check in" by default.
  triggerLabel?: string;
  // e.g. "Check in PC-00041" or "Check in 3 assets".
  title: string;
  // e.g. "Take it back from Aysel Huseynova."
  description: string;
  statuses: Choice[];
  // Chosen when the dialog opens, e.g. "In storage".
  defaultStatusId: number | null;
  onSubmit: AssignmentSubmit<CheckinValues>;
};

// Takes one asset, or a selection, back and sets the status it returns to.
export function CheckinDialog({
  triggerLabel,
  title,
  description,
  statuses,
  defaultStatusId,
  onSubmit,
}: CheckinDialogProps) {
  const t = useTranslations("Checkin");
  const [statusId, setStatusId] = useState(defaultStatusId);

  return (
    <AssignmentDialog
      triggerLabel={triggerLabel ?? t("trigger")}
      triggerIcon={LogIn}
      title={title}
      description={description}
      submitLabel={t("submit")}
      onOpen={() => setStatusId(defaultStatusId)}
      onSubmit={(note) => onSubmit({ statusId, note })}
    >
      {(fieldErrors, clearFieldError) => (
        <ChoiceField
          label={t("status")}
          value={statusId}
          onChange={(id) => {
            setStatusId(id);
            clearFieldError("statusId");
          }}
          choices={statuses}
          placeholder={t("choose")}
          error={fieldErrors.statusId}
          description={t("statusHint")}
        />
      )}
    </AssignmentDialog>
  );
}
