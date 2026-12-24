-- DropForeignKey
ALTER TABLE "ProcurementItem" DROP CONSTRAINT "ProcurementItem_locationId_fkey";

-- DropForeignKey
ALTER TABLE "ProcurementPurchase" DROP CONSTRAINT "ProcurementPurchase_supplierId_fkey";

-- AddForeignKey
ALTER TABLE "ProcurementItem" ADD CONSTRAINT "ProcurementItem_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProcurementPurchase" ADD CONSTRAINT "ProcurementPurchase_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
