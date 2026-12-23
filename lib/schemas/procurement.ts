import { z } from "zod";
import { Currency } from "@/lib/generated/prisma/enums";
import {
  optionalPattern,
  optionalText,
  requiredChoice,
} from "@/lib/schemas/asset";

export const PROCUREMENT_NAME_MAX_LENGTH = 100;
export const PROCUREMENT_NOTE_MAX_LENGTH = 500;
// Far above any real purchase; stops typos like 1000000.
export const PROCUREMENT_QUANTITY_MAX = 100000;

export const procurementItemIdSchema = z.number().int().positive();

// The currencies a price can be in, in the order the form offers them.
export const currencyLabels: Record<Currency, string> = {
  AZN: "AZN (₼)",
  USD: "USD ($)",
  EUR: "EUR (€)",
};

export const currencyOptions = Object.entries(currencyLabels).map(
  ([value, label]) => ({ value: value as Currency, label }),
);

// Chosen from a list; null when nothing is chosen.
const optionalId = z.number().int().positive().nullable();

// "2026-03-14" from a date input, stored as that day.
const isDateText = (text: string) => !Number.isNaN(Date.parse(text));

function requiredDate(message: string) {
  return z
    .string()
    .trim()
    .min(1, { error: message, abort: true })
    .refine(isDateText, "Enter a valid date.")
    .transform((text) => new Date(text));
}

// Same; "" when not set.
function optionalDate() {
  return z
    .string()
    .trim()
    .refine((text) => text === "" || isDateText(text), "Enter a valid date.")
    .transform((text) => (text === "" ? null : new Date(text)));
}

// ─── Item ────────────────────────────────────────────────────────────────────

// What a stock is: one product of one company. Its quantity comes from
// purchases and disposals, never typed here.
const itemShape = {
  name: z
    .string()
    .trim()
    .min(1, "Name is required.")
    .max(
      PROCUREMENT_NAME_MAX_LENGTH,
      `Use at most ${PROCUREMENT_NAME_MAX_LENGTH} characters.`,
    ),
  categoryId: requiredChoice("Choose a category."),
  companyId: requiredChoice("Choose a company."),
  locationId: optionalId,
  note: optionalText(PROCUREMENT_NOTE_MAX_LENGTH),
};

// ─── Purchase ────────────────────────────────────────────────────────────────

// One batch: how many, at what price, when, from whom, and its warranty.
// The price may be unknown, e.g. for chairs bought years before AMS.
const purchaseShape = {
  quantity: z
    .string()
    .trim()
    .refine((text) => /^\d+$/.test(text), "Enter a whole number.")
    .transform(Number)
    .refine((value) => value >= 1, "Enter at least 1.")
    .refine(
      (value) => value <= PROCUREMENT_QUANTITY_MAX,
      `Enter at most ${PROCUREMENT_QUANTITY_MAX}.`,
    ),
  // Per piece. Up to 99,999,999.99; kept as text, so no cents are lost.
  unitPrice: optionalPattern(
    11,
    /^\d{1,8}(\.\d{1,2})?$/,
    "Enter an amount, e.g. 120 or 120.50.",
  ),
  currency: z.enum(Currency).nullable(),
  purchasedOn: requiredDate("Enter the purchase date."),
  warrantyEnd: optionalDate(),
  supplierId: optionalId,
};

type PurchaseFields = {
  unitPrice: string | null;
  currency: Currency | null;
  purchasedOn: Date;
  warrantyEnd: Date | null;
};

// A price needs its currency, and a warranty cannot end before the purchase.
// The date may not be in the future: a purchase is entered once it arrives.
function checkPurchase(purchase: PurchaseFields, ctx: z.RefinementCtx) {
  if (purchase.unitPrice !== null && purchase.currency === null) {
    ctx.addIssue({
      code: "custom",
      path: ["currency"],
      message: "Choose the currency of the price.",
    });
  }
  if (purchase.purchasedOn > new Date()) {
    ctx.addIssue({
      code: "custom",
      path: ["purchasedOn"],
      message: "The purchase date cannot be in the future.",
    });
  }
  if (purchase.warrantyEnd && purchase.warrantyEnd < purchase.purchasedOn) {
    ctx.addIssue({
      code: "custom",
      path: ["warrantyEnd"],
      message: "The warranty cannot end before the purchase date.",
    });
  }
}

// Without a price, a chosen currency means nothing, so it is dropped.
function withoutLoneCurrency<Purchase extends PurchaseFields>(
  purchase: Purchase,
): Purchase {
  return {
    ...purchase,
    currency: purchase.unitPrice === null ? null : purchase.currency,
  };
}

// ─── Forms ───────────────────────────────────────────────────────────────────

// A new item with its first purchase. The purchase has its own note, e.g.
// "Bought before AMS"; the item's note is about the product.
export const newProcurementItemSchema = z
  .object({
    ...itemShape,
    ...purchaseShape,
    purchaseNote: optionalText(PROCUREMENT_NOTE_MAX_LENGTH),
  })
  .superRefine(checkPurchase)
  .transform(withoutLoneCurrency);

export type NewProcurementItemValues = z.input<typeof newProcurementItemSchema>;
export type NewProcurementItemData = z.output<typeof newProcurementItemSchema>;
