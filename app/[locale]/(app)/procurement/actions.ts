"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { AssignmentErrors } from "@/lib/assets/checkout";
import { getCurrentUser } from "@/lib/current-user";
import { can } from "@/lib/permissions";
import {
  getProcurementItemPath,
  PROCUREMENT_PATH,
} from "@/lib/procurement/queries";
import {
  addProcurementPurchase,
  createProcurementItem,
  deleteProcurementItem,
  disposeProcurementItems,
  updateProcurementItem,
} from "@/lib/procurement/stock";
import {
  newProcurementItemSchema,
  procurementDisposalSchema,
  procurementItemIdSchema,
  procurementItemSchema,
  procurementPurchaseSchema,
  type NewProcurementItemValues,
  type ProcurementDisposalValues,
  type ProcurementItemValues,
  type ProcurementPurchaseValues,
} from "@/lib/schemas/procurement";
import { getFirstFieldErrors } from "@/lib/schemas/validation";

const NO_PERMISSION: AssignmentErrors = {
  message: "Only procurement staff and admins can edit procurement items.",
};

const UNKNOWN_ITEM: AssignmentErrors = { message: "Unknown item." };

// The acting user, or null when they may not edit.
async function getProcurementEditor() {
  const user = await getCurrentUser();
  return can(user.role, "procurement:edit") ? user : null;
}

// Adds an item with its first purchase and opens its page; returns the
// errors otherwise.
export async function submitNewProcurementItem(
  values: NewProcurementItemValues,
): Promise<AssignmentErrors> {
  const editor = await getProcurementEditor();
  if (!editor) return NO_PERMISSION;
  const input = newProcurementItemSchema.safeParse(values);
  if (!input.success)
    return {
      fields: getFirstFieldErrors(
        input.error,
        await getTranslations("Validation"),
      ),
    };

  const created = await createProcurementItem({
    data: input.data,
    actorId: editor.id,
  });
  if ("errors" in created) return created.errors;
  redirect(getProcurementItemPath(created.id));
}

// Saves the edit form and opens the item's page. `itemId` is bound by the
// page, but still validated like the rest.
export async function submitProcurementItemEdit(
  itemId: unknown,
  values: ProcurementItemValues,
): Promise<AssignmentErrors> {
  const editor = await getProcurementEditor();
  if (!editor) return NO_PERMISSION;
  const id = procurementItemIdSchema.safeParse(itemId);
  if (!id.success) return UNKNOWN_ITEM;
  const input = procurementItemSchema.safeParse(values);
  if (!input.success)
    return {
      fields: getFirstFieldErrors(
        input.error,
        await getTranslations("Validation"),
      ),
    };

  const saved = await updateProcurementItem({
    itemId: id.data,
    data: input.data,
    actorId: editor.id,
  });
  if ("errors" in saved) return saved.errors;
  redirect(getProcurementItemPath(id.data));
}

// Adds another batch from the item's page; null when done.
export async function submitProcurementPurchase(
  itemId: unknown,
  values: ProcurementPurchaseValues,
): Promise<AssignmentErrors | null> {
  const editor = await getProcurementEditor();
  if (!editor) return NO_PERMISSION;
  const id = procurementItemIdSchema.safeParse(itemId);
  if (!id.success) return UNKNOWN_ITEM;
  const input = procurementPurchaseSchema.safeParse(values);
  if (!input.success)
    return {
      fields: getFirstFieldErrors(
        input.error,
        await getTranslations("Validation"),
      ),
    };

  const saved = await addProcurementPurchase({
    itemId: id.data,
    data: input.data,
    actorId: editor.id,
  });
  if ("errors" in saved) return saved.errors;
  refresh();
  return null;
}

// Disposes of some from the item's page; null when done.
export async function submitProcurementDisposal(
  itemId: unknown,
  values: ProcurementDisposalValues,
): Promise<AssignmentErrors | null> {
  const editor = await getProcurementEditor();
  if (!editor) return NO_PERMISSION;
  const id = procurementItemIdSchema.safeParse(itemId);
  if (!id.success) return UNKNOWN_ITEM;
  const input = procurementDisposalSchema.safeParse(values);
  if (!input.success)
    return {
      fields: getFirstFieldErrors(
        input.error,
        await getTranslations("Validation"),
      ),
    };

  const saved = await disposeProcurementItems({
    itemId: id.data,
    data: input.data,
    actorId: editor.id,
  });
  if ("errors" in saved) return saved.errors;
  refresh();
  return null;
}

// Deletes an item entered by mistake and opens the list; returns the errors
// otherwise. `itemId` is bound by the page, but still validated.
export async function submitProcurementItemDelete(
  itemId: unknown,
): Promise<AssignmentErrors> {
  const editor = await getProcurementEditor();
  if (!editor) return NO_PERMISSION;
  const id = procurementItemIdSchema.safeParse(itemId);
  if (!id.success) return UNKNOWN_ITEM;

  const deleted = await deleteProcurementItem(id.data);
  if ("errors" in deleted) return deleted.errors;
  redirect(PROCUREMENT_PATH);
}
