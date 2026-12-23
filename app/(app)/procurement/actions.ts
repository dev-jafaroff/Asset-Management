"use server";

import { redirect } from "next/navigation";
import type { AssignmentErrors } from "@/lib/assets/checkout";
import { getCurrentUser } from "@/lib/current-user";
import { Prisma } from "@/lib/generated/prisma/client";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { PROCUREMENT_PATH } from "@/lib/procurement/queries";
import { getFirstFieldErrors } from "@/lib/schemas/asset";
import {
  newProcurementItemSchema,
  type NewProcurementItemValues,
} from "@/lib/schemas/procurement";

const NO_PERMISSION: AssignmentErrors = {
  message: "Only procurement staff and admins can edit procurement items.",
};

// The acting user, or null when they may not edit.
async function getProcurementEditor() {
  const user = await getCurrentUser();
  return can(user.role, "procurement:edit") ? user : null;
}

// Adds an item with its first purchase, and its "Created" history entry,
// all or nothing; then opens the list. Returns the errors otherwise.
export async function submitNewProcurementItem(
  values: NewProcurementItemValues,
): Promise<AssignmentErrors> {
  const editor = await getProcurementEditor();
  if (!editor) return NO_PERMISSION;
  const input = newProcurementItemSchema.safeParse(values);
  if (!input.success) return { fields: getFirstFieldErrors(input.error) };

  const {
    name,
    categoryId,
    companyId,
    locationId,
    note,
    purchaseNote,
    ...purchase
  } = input.data;
  try {
    await prisma.procurementItem.create({
      data: {
        name,
        categoryId,
        companyId,
        locationId,
        note,
        purchases: {
          create: { ...purchase, note: purchaseNote, actorId: editor.id },
        },
        events: { create: { type: "CREATED", actorId: editor.id } },
      },
      select: { id: true },
    });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError)) throw error;
    // One stock per product and company: a new batch goes to the item.
    if (error.code === "P2002") {
      return {
        fields: {
          name: "This company already has an item with this name. Add the purchase to it instead.",
        },
      };
    }
    if (error.code === "P2003") {
      return {
        message:
          "A chosen category, company, location or supplier no longer exists. Reload the page.",
      };
    }
    throw error;
  }
  redirect(PROCUREMENT_PATH);
}
