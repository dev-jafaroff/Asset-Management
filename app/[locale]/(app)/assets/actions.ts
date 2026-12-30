"use server";

import { refresh } from "next/cache";
import type { z } from "zod";
import {
  authorizeBulk,
  finishBulk,
  runBulk,
  type BulkActionResult,
} from "@/lib/assets/bulk-actions";
import {
  changeAssetStatus,
  checkInAsset,
  checkOutAsset,
  setAssetProblem,
  type AssignmentErrors,
} from "@/lib/assets/checkout";
import {
  assetIdSchema,
  assetIdsSchema,
  bulkCheckoutSchema,
  checkinSchema,
  problemChangeSchema,
  statusChangeSchema,
  type BulkCheckoutValues,
  type CheckinValues,
  type ProblemChangeValues,
  type StatusChangeValues,
} from "@/lib/schemas/asset";

// Actions on the assets of a list, on "All assets" and per type: the
// selection, and the problem of one asset on the repair list.

// Checks the role, the dialog's values and the selection. The ids come from
// the browser, so they are validated like the rest.
async function parseSelection<Schema extends z.ZodType>(
  assetIds: unknown,
  values: unknown,
  schema: Schema,
) {
  const input = await authorizeBulk(values, schema);
  if ("errors" in input) return input;
  const ids = assetIdsSchema.safeParse(assetIds);
  if (!ids.success) {
    return { errors: { message: ids.error.issues[0]?.message } };
  }
  return { ...input, assetIds: ids.data };
}

// Hands every selected asset to the same person, company or location.
export async function bulkCheckOut(
  assetIds: unknown,
  values: BulkCheckoutValues,
): Promise<BulkActionResult> {
  const input = await parseSelection(assetIds, values, bulkCheckoutSchema);
  if ("errors" in input) return input;
  const { actorId } = input;
  return finishBulk(
    await runBulk(input.assetIds, (assetId) =>
      checkOutAsset({ assetId, actorId, ...input.values }),
    ),
  );
}

// Takes every selected asset back, with the same status.
export async function bulkCheckIn(
  assetIds: unknown,
  values: CheckinValues,
): Promise<BulkActionResult> {
  const input = await parseSelection(assetIds, values, checkinSchema);
  if ("errors" in input) return input;
  const { actorId } = input;
  return finishBulk(
    await runBulk(input.assetIds, (assetId) =>
      checkInAsset({ assetId, actorId, ...input.values }),
    ),
  );
}

// Gives every selected asset the same status, e.g. "In repair".
export async function bulkChangeStatus(
  assetIds: unknown,
  values: StatusChangeValues,
): Promise<BulkActionResult> {
  const input = await parseSelection(assetIds, values, statusChangeSchema);
  if ("errors" in input) return input;
  const { actorId } = input;
  return finishBulk(
    await runBulk(input.assetIds, (assetId) =>
      changeAssetStatus({ assetId, actorId, ...input.values }),
    ),
  );
}

// Writes what is wrong with one asset out of use, from the repair list; null
// when done. The list reloads, so the Problem column shows it.
export async function submitAssetProblem(
  assetId: unknown,
  values: ProblemChangeValues,
): Promise<AssignmentErrors | null> {
  const input = await authorizeBulk(values, problemChangeSchema);
  if ("errors" in input) return input.errors;
  const id = assetIdSchema.safeParse(assetId);
  if (!id.success) return { message: "Unknown asset." };

  const refused = await setAssetProblem({
    assetId: id.data,
    actorId: input.actorId,
    problem: input.values.problem,
  });
  if (refused) return { message: refused };
  refresh();
  return null;
}
