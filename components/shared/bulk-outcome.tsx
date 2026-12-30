import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { BulkActionResult, BulkSummary } from "@/lib/assets/bulk-actions";
import type { AssignmentErrors } from "@/lib/assets/checkout";

// What was done to several assets; names its message in Bulk.outcome.
export type BulkAction = "checkedOut" | "checkedIn" | "updated";

// What an action on several assets did, with its summary.
export type BulkOutcome = BulkSummary & { action: BulkAction };

// Turns a bulk action's result into what its dialog expects: the errors to
// show, or null once it ran, after `onDone` got the outcome to show.
export function handleBulkResult(
  result: BulkActionResult,
  action: BulkAction,
  onDone: (outcome: BulkOutcome) => void,
): AssignmentErrors | null {
  if ("errors" in result) return result.errors;
  onDone({ ...result.summary, action });
  return null;
}

type BulkOutcomeMessageProps = {
  outcome: BulkOutcome;
  onDismiss: () => void;
};

// e.g. "Checked out 2 assets. Skipped 1: PC-00007 — In repair assets cannot
// be checked out." Shown by the list's selection bar and the user page.
export function BulkOutcomeMessage({
  outcome,
  onDismiss,
}: BulkOutcomeMessageProps) {
  const t = useTranslations();
  const { action, done, skipped, accessories = 0 } = outcome;
  // e.g. "3 assets and 2 accessories"; a count of 0 is left out.
  const assets = t("Counts.asset", { count: done });
  const pieces = t("Counts.accessory", { count: accessories });
  const changed =
    done > 0 && accessories > 0
      ? t("Bulk.outcome.both", { assets, accessories: pieces })
      : done > 0
        ? assets
        : accessories > 0
          ? pieces
          : null;

  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-sm"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="font-medium">
          {changed
            ? t(`Bulk.outcome.${action}`, { items: changed })
            : t("Bulk.outcome.nothing")}
        </p>
        {skipped.length > 0 && (
          <div className="text-muted-foreground">
            <p>{t("Bulk.outcome.skipped", { count: skipped.length })}</p>
            <ul className="list-inside list-disc">
              {skipped.map((asset) => (
                <li key={asset.assetId}>
                  <span className="font-medium text-foreground">
                    {asset.name}
                  </span>
                  {" — "}
                  {asset.reason}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={onDismiss}
        aria-label={t("Bulk.outcome.dismiss")}
      >
        <X aria-hidden />
      </Button>
    </div>
  );
}
