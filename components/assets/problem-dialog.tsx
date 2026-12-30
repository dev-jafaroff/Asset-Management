"use client";

import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { submitAssetProblem } from "@/app/[locale]/(app)/assets/actions";
import {
  AssignmentDialog,
  InputField,
} from "@/components/assets/assignment-dialog";
import { ASSET_PROBLEM_MAX_LENGTH } from "@/lib/schemas/asset";

type ProblemDialogProps = {
  assetId: number;
  // e.g. "PC-00012", in the title.
  assetName: string;
  problem: string | null;
};

// Writes what is wrong with a device out of use, on the In repair and Broken
// lists; the repair act prints it. Empty clears it.
export function ProblemDialog({
  assetId,
  assetName,
  problem,
}: ProblemDialogProps) {
  const t = useTranslations();
  const [value, setValue] = useState("");

  return (
    <AssignmentDialog
      triggerLabel={problem ? t("Common.edit") : t("Common.add")}
      triggerIcon={Pencil}
      triggerVariant="ghost"
      title={t("Problem.title", { name: assetName })}
      description={t("Problem.description")}
      submitLabel={t("Common.save")}
      withNote={false}
      onOpen={() => setValue(problem ?? "")}
      onSubmit={() => submitAssetProblem(assetId, { problem: value })}
    >
      {(fieldErrors, clearFieldError) => (
        <InputField
          label={t("Problem.label")}
          value={value}
          onChange={(next) => {
            setValue(next);
            clearFieldError("problem");
          }}
          placeholder={t("Problem.placeholder")}
          maxLength={ASSET_PROBLEM_MAX_LENGTH}
          error={fieldErrors.problem}
          description={t("Problem.hint")}
        />
      )}
    </AssignmentDialog>
  );
}
