"use server";

import {
  authorizeBulk,
  checkInEverything,
  finishBulk,
  type BulkActionResult,
} from "@/lib/assets/bulk-actions";
import { checkinSchema, type CheckinValues } from "@/lib/schemas/asset";
import { userIdSchema } from "@/lib/schemas/user";

// Offboarding: takes back everything the person holds (checkInEverything).
// `userId` is bound by the page, but it still comes from the browser, so it
// is validated like the rest.
export async function checkInAllFromUser(
  userId: unknown,
  values: CheckinValues,
): Promise<BulkActionResult> {
  const input = await authorizeBulk(values, checkinSchema);
  if ("errors" in input) return input;
  const id = userIdSchema.safeParse(userId);
  if (!id.success) return { errors: { message: "Unknown person." } };

  const summary = await checkInEverything({
    userId: id.data,
    actorId: input.actorId,
    ...input.values,
  });
  if (!summary) {
    return { errors: { message: "They hold nothing to take back." } };
  }
  return finishBulk(summary);
}
