import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { submitProcurementItemEdit } from "@/app/[locale]/(app)/procurement/actions";
import { AssetFormFallback } from "@/components/assets/asset-form";
import { PageHeader } from "@/components/layout/page-header";
import { ItemForm } from "@/components/procurement/item-form";
import { getCurrentUser } from "@/lib/current-user";
import { can } from "@/lib/permissions";
import { getRouteProcurementItem } from "@/lib/procurement/item-detail";
import {
  getProcurementItemFormOptions,
  getProcurementItemPath,
  PROCUREMENT_PATH,
} from "@/lib/procurement/queries";

type EditItemPageProps = PageProps<"/[locale]/procurement/[id]/edit">;

export async function generateMetadata({
  params,
}: EditItemPageProps): Promise<Metadata> {
  const item = await getRouteProcurementItem(await params);
  return { title: `Edit ${item.name}` };
}

// The item and the lists are read per request, so they stream in.
export default function EditProcurementItemPage({ params }: EditItemPageProps) {
  return (
    <div className="max-w-4xl">
      <Suspense fallback={<AssetFormFallback />}>
        <EditItemContent params={params} />
      </Suspense>
    </div>
  );
}

async function EditItemContent({ params }: Pick<EditItemPageProps, "params">) {
  const user = await getCurrentUser();
  // The list and the item are hidden too; this covers a typed link.
  if (!can(user.role, "procurement:edit")) redirect(PROCUREMENT_PATH);
  const item = await getRouteProcurementItem(await params);
  const itemPath = getProcurementItemPath(item.id);

  return (
    <>
      <PageHeader
        title={`Edit ${item.name}`}
        breadcrumbs={[
          { label: "Items", href: PROCUREMENT_PATH },
          { label: item.name, href: itemPath },
          { label: "Edit" },
        ]}
      />
      {/* Next keeps a page's state when you leave it (React Activity), so a
          form opened again would show the values from before the last save.
          A new key on every save starts it from the saved record. */}
      <ItemForm
        key={item.updatedAt.getTime()}
        mode="edit"
        {...await getProcurementItemFormOptions()}
        defaultValues={{
          name: item.name,
          categoryId: item.category.id,
          companyId: item.company.id,
          locationId: item.location?.id ?? null,
          note: item.note ?? "",
        }}
        action={submitProcurementItemEdit.bind(null, item.id)}
        submitLabel="Save changes"
        cancelHref={itemPath}
      />
    </>
  );
}
