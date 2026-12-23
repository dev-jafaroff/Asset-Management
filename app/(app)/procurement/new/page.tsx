import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { submitNewProcurementItem } from "@/app/(app)/procurement/actions";
import { AssetFormFallback } from "@/components/assets/asset-form";
import { PageHeader } from "@/components/layout/page-header";
import { ItemForm } from "@/components/procurement/item-form";
import { getCurrentUser } from "@/lib/current-user";
import { can } from "@/lib/permissions";
import {
  getProcurementItemFormOptions,
  PROCUREMENT_PATH,
} from "@/lib/procurement/queries";

export const metadata: Metadata = { title: "New procurement item" };

export default function NewProcurementItemPage() {
  return (
    <div className="max-w-4xl">
      <PageHeader
        title="New item"
        breadcrumbs={[
          { label: "Items", href: PROCUREMENT_PATH },
          { label: "New" },
        ]}
      />
      <Suspense fallback={<AssetFormFallback />}>
        <NewItemForm />
      </Suspense>
    </div>
  );
}

// The lists are read per request, so they stream in.
async function NewItemForm() {
  const user = await getCurrentUser();
  // The "New item" button is hidden too; this covers a typed link.
  if (!can(user.role, "procurement:edit")) redirect(PROCUREMENT_PATH);

  return (
    <ItemForm
      {...await getProcurementItemFormOptions()}
      defaultValues={{
        name: "",
        categoryId: null,
        companyId: null,
        locationId: null,
        note: "",
        quantity: "",
        purchasedOn: "",
        unitPrice: "",
        currency: "AZN",
        warrantyEnd: "",
        supplierId: null,
        purchaseNote: "",
      }}
      action={submitNewProcurementItem}
      cancelHref={PROCUREMENT_PATH}
    />
  );
}
