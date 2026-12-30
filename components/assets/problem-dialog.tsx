"use client";

import { Pencil } from "lucide-react";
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
  const [value, setValue] = useState("");

  return (
    <AssignmentDialog
      triggerLabel={problem ? "Edit" : "Add"}
      triggerIcon={Pencil}
      triggerVariant="ghost"
      title={`Problem of ${assetName}`}
      description="What is wrong with it. It goes on the repair act and into the asset history."
      submitLabel="Save"
      withNote={false}
      onOpen={() => setValue(problem ?? "")}
      onSubmit={() => submitAssetProblem(assetId, { problem: value })}
    >
      {(fieldErrors, clearFieldError) => (
        <InputField
          label="Problem"
          value={value}
          onChange={(next) => {
            setValue(next);
            clearFieldError("problem");
          }}
          placeholder="e.g. Does not charge"
          maxLength={ASSET_PROBLEM_MAX_LENGTH}
          error={fieldErrors.problem}
          description="Leave it empty to clear it."
        />
      )}
    </AssignmentDialog>
  );
}
