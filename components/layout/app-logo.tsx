import Image from "next/image";
import Link from "next/link";
import { BrandMark, type BrandMarkSize } from "@/components/layout/brand-mark";
import { cn } from "@/lib/utils";
import poweredByDark from "@/public/brand/powered-by-dark.png";
import poweredBy from "@/public/brand/powered-by.png";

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

const POWERED_BY_NAME = "Babek Jafarov Dev Studio";

// Who built AMS, centered at the foot of the menu. The logo has a version
// for each theme; the hidden one is not read out either.
export function PoweredBy() {
  return (
    <div className="flex shrink-0 flex-col items-center gap-1.5 px-4 pt-3 pb-5">
      <Image
        src={poweredBy}
        alt={POWERED_BY_NAME}
        className="h-auto w-28 dark:hidden"
      />
      <Image
        src={poweredByDark}
        alt={POWERED_BY_NAME}
        className="hidden h-auto w-28 dark:block"
      />
      <span className="text-xs text-muted-foreground">Powered by</span>
    </div>
  );
}
