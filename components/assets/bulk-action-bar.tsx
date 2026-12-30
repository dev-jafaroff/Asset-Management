"use client";

import {
  CircleDot,
  ClipboardList,
  Printer,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  bulkChangeStatus,
  bulkCheckIn,
  bulkCheckOut,
} from "@/app/[locale]/(app)/assets/actions";
import {
  AssignmentDialog,
  ChoiceField,
  InputField,
  type AssignmentSubmit,
} from "@/components/assets/assignment-dialog";
import { CheckinDialog } from "@/components/assets/checkin-dialog";
import { CheckoutDialog } from "@/components/assets/checkout-dialog";
import {
  BulkOutcomeMessage,
  handleBulkResult,
  type BulkOutcome,
} from "@/components/shared/bulk-outcome";
import { Button } from "@/components/ui/button";
import type { BulkActionOptions } from "@/lib/assets/asset-form-options";
import { getAssetTypeConfig } from "@/lib/assets/asset-types";
import type { BulkActionResult } from "@/lib/assets/bulk-actions";
import { keepsProblem } from "@/lib/assets/format";
import type { AssetListItem } from "@/lib/assets/queries";
import { getRepairActPath } from "@/lib/assets/repair-act";
import { getLabelPrintPath } from "@/lib/labels/tapes";
import {
  ASSET_PROBLEM_MAX_LENGTH,
  type CheckoutValues,
  type StatusChangeValues,
} from "@/lib/schemas/asset";
import { formatCount } from "@/lib/utils";

type BulkActionBarProps = {
  // The selected rows, in the list's order.
  selected: AssetListItem[];
  options: BulkActionOptions;
  onClear: () => void;
};

// Above an asset list: what is selected and what can be done with it, or,
// once an action ran, what it did.
export function BulkActionBar({
  selected,
  options,
  onClear,
}: BulkActionBarProps) {
  const [outcome, setOutcome] = useState<BulkOutcome | null>(null);

  // A new selection starts a new round, so the old summary goes.
  if (selected.length > 0 && outcome) setOutcome(null);

  if (selected.length === 0) {
    return outcome ? (
      <BulkOutcomeMessage
        outcome={outcome}
        onDismiss={() => setOutcome(null)}
      />
    ) : null;
  }

  const assetIds = selected.map((asset) => asset.id);
  const count = formatCount(selected.length, "asset");

  // Runs the action on the selection; the dialog closes and the summary shows.
  function submitWith<Values>(
    action: (assetIds: number[], values: Values) => Promise<BulkActionResult>,
    actionLabel: string,
  ): AssignmentSubmit<Values> {
    return async (values) => {
      const result = await action(assetIds, values);
      return handleBulkResult(result, actionLabel, (outcome) => {
        setOutcome(outcome);
        onClear();
      });
    };
  }

  // All selected assets must go to the same kind of holder, e.g. PCs and
  // monitors to a person, but not PCs and access points together.
  const assignTargets = [
    ...new Set(
      selected.map((asset) => getAssetTypeConfig(asset.type).assignTo),
    ),
  ];
  const [assignTo] = assignTargets;
  const canCheckOut = assignTargets.length === 1;

  // Phones and VMs have no tag, so no label.
  const labeledIds = selected
    .filter((asset) => asset.assetTag)
    .map((asset) => asset.id);
  // The repair act lists devices out of use (In repair, Broken) only.
  const canPrintRepairAct = selected.every((asset) =>
    keepsProblem(asset.status.type),
  );

  return (
    <div
      role="region"
      aria-label="Selected assets"
      className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/50 px-3 py-2"
    >
      <span className="mr-2 text-sm font-medium">
        {selected.length} selected
      </span>

      <CheckoutDialog
        title={`Check out ${count}`}
        description={`Every selected asset goes to the same ${assignTo}.`}
        assignTo={assignTo}
        holders={options.holders[assignTo] ?? []}
        disabled={!canCheckOut}
        onSubmit={submitWith(
          (ids, values: CheckoutValues) =>
            bulkCheckOut(ids, { ...values, assignTo }),
          "Checked out",
        )}
      />
      <CheckinDialog
        title={`Check in ${count}`}
        description="Take them back from whoever has them."
        statuses={options.statuses}
        defaultStatusId={options.defaultStatusId}
        onSubmit={submitWith(bulkCheckIn, "Checked in")}
      />
      <StatusDialog
        title={`Change the status of ${count}`}
        statuses={options.statuses}
        problemStatusIds={options.problemStatusIds}
        onSubmit={submitWith(bulkChangeStatus, "Updated")}
      />
      <PrintPageButton
        icon={Printer}
        label="Print labels"
        href={labeledIds.length > 0 ? getLabelPrintPath(labeledIds) : null}
      />
      <PrintPageButton
        icon={ClipboardList}
        label="Repair act"
        href={canPrintRepairAct ? getRepairActPath(assetIds) : null}
      />

      <Button variant="ghost" size="sm" onClick={onClear}>
        <X aria-hidden />
        Clear
      </Button>

      {!canCheckOut && (
        <p className="basis-full text-xs text-muted-foreground">
          To check out, select assets that go to the same kind of holder:
          people, companies or locations.
        </p>
      )}
      {!canPrintRepairAct && (
        <p className="basis-full text-xs text-muted-foreground">
          For a repair act, select assets that are out of use, e.g. In repair or
          Broken.
        </p>
      )}
    </div>
  );
}

// Opens a print page (labels, the repair act) in a new tab, so the
// selection here stays. Off when it has nothing to print.
function PrintPageButton({
  icon: Icon,
  label,
  href,
}: {
  icon: LucideIcon;
  label: string;
  href: string | null;
}) {
  const content = (
    <>
      <Icon aria-hidden />
      {label}
    </>
  );
  if (!href) {
    return (
      <Button variant="outline" size="sm" disabled>
        {content}
      </Button>
    );
  }
  return (
    <Button
      variant="outline"
      size="sm"
      nativeButton={false}
      render={<Link href={href} target="_blank" rel="noopener" />}
    >
      {content}
    </Button>
  );
}

type StatusDialogProps = {
  title: string;
  statuses: BulkActionOptions["statuses"];
  problemStatusIds: BulkActionOptions["problemStatusIds"];
  onSubmit: AssignmentSubmit<StatusChangeValues>;
};

// Gives the selection a new status, e.g. "In repair". Holders stay. A status
// out of use also asks what is wrong, for the repair act.
function StatusDialog({
  title,
  statuses,
  problemStatusIds,
  onSubmit,
}: StatusDialogProps) {
  const [statusId, setStatusId] = useState<number | null>(null);
  const [problem, setProblem] = useState("");
  const asksProblem = statusId !== null && problemStatusIds.includes(statusId);

  return (
    <AssignmentDialog
      triggerLabel="Change status"
      triggerIcon={CircleDot}
      title={title}
      description="They stay with whoever has them, unless the status takes them out of use."
      submitLabel="Change status"
      notePlaceholder="Optional, e.g. Sent for repair, ticket 1234"
      onOpen={() => {
        setStatusId(null);
        setProblem("");
      }}
      onSubmit={(note) =>
        onSubmit({ statusId, problem: asksProblem ? problem : "", note })
      }
    >
      {(fieldErrors, clearFieldError) => (
        <>
          <ChoiceField
            label="New status"
            value={statusId}
            onChange={(id) => {
              setStatusId(id);
              clearFieldError("statusId");
            }}
            choices={statuses}
            placeholder="Choose a status"
            error={fieldErrors.statusId}
            description="A status that takes them out of use, e.g. Lost, also checks them in."
          />
          {asksProblem && (
            <InputField
              label="Problem"
              value={problem}
              onChange={(value) => {
                setProblem(value);
                clearFieldError("problem");
              }}
              placeholder="e.g. Does not charge"
              maxLength={ASSET_PROBLEM_MAX_LENGTH}
              error={fieldErrors.problem}
              description="Goes on the repair act. Empty keeps the problem already written."
            />
          )}
        </>
      )}
    </AssignmentDialog>
  );
}
