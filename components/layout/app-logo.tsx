import Link from "next/link";
import { BrandMark, type BrandMarkSize } from "@/components/layout/brand-mark";
import { cn } from "@/lib/utils";

// The brand, linking home.
export function AppLogo({
  size,
  className,
}: {
  size?: BrandMarkSize;
  className?: string;
}) {
  return (
    <Link href="/" className={cn("flex items-center", className)}>
      <BrandMark size={size} />
    </Link>
  );
}
