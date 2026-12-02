import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { ScanToOpen } from "@/components/scan/scan-to-open";

export const metadata: Metadata = { title: "Scan" };

export default function ScanPage() {
  return (
    <div className="flex flex-col">
      <PageHeader
        title="Scan"
        description="Open an asset by its QR label, new or from Snipe-IT."
      />
      <ScanToOpen />
    </div>
  );
}
