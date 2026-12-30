"use client";

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  AssignmentDialog,
  ChoiceField,
  type AssignmentSubmit,
} from "@/components/assets/assignment-dialog";
import type { Choice } from "@/components/shared/choice-select";
import type { AssignTarget } from "@/lib/assets/asset-types";
import type { CheckoutValues } from "@/lib/schemas/asset";

// People are many, so they are searched; companies and locations fit in a
// short list. Labels come from Checkout.holder.<assignTo>.
const searchableHolders: Record<AssignTarget, boolean> = {
  user: true,
  company: false,
  location: false,
};

type CheckoutDialogProps = {
  // e.g. "Check out PC-00041" or "Check out 3 assets".
  title: string;
  // e.g. "Choose the user it goes to."
  description: string;
  assignTo: AssignTarget;
  // The people, companies or locations it can go to.
  holders: Choice[];
  // Chosen when the dialog opens, e.g. the device's Intune primary user.
  defaultHolderId?: number;
  disabled?: boolean;
  onSubmit: AssignmentSubmit<CheckoutValues>;
};

// Hands one asset, or a selection, to a person, company or location.
export function CheckoutDialog({
  title,
  description,
  assignTo,
  holders,
  defaultHolderId,
  disabled,
  onSubmit,
}: CheckoutDialogProps) {
  const [holderId, setHolderId] = useState<number | null>(
    defaultHolderId ?? null,
  );
  const t = useTranslations("Checkout");

  return (
    <AssignmentDialog
      triggerLabel={t("trigger")}
      triggerIcon={LogOut}
      disabled={disabled}
      title={title}
      description={description}
      submitLabel={t("submit")}
      onOpen={() => setHolderId(defaultHolderId ?? null)}
      onSubmit={(note) => onSubmit({ holderId, note })}
    >
      {(fieldErrors, clearFieldError) => (
        <ChoiceField
          label={t(`holder.${assignTo}.label`)}
          value={holderId}
          onChange={(id) => {
            setHolderId(id);
            clearFieldError("holderId");
          }}
          choices={holders}
          placeholder={t(`holder.${assignTo}.placeholder`)}
          searchable={searchableHolders[assignTo]}
          error={fieldErrors.holderId}
        />
      )}
    </AssignmentDialog>
  );
}
