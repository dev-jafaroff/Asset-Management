import Image from "next/image";
import { cn } from "@/lib/utils";
import mark from "@/public/brand/mark.png";

// The product name, one word beside each row of the mark's cubes, in that
// row's color (--brand-1…3 in app/globals.css).
const words = [
  { text: "Asset", className: "text-brand-1" },
  { text: "Management", className: "text-brand-2" },
  { text: "System", className: "text-brand-3" },
] as const;

// The mark's height sets the size; the words follow it.
const sizes = {
  sm: { mark: "h-10", words: "text-[0.6875rem]" },
  // Printed acts.
  md: { mark: "h-13", words: "text-[0.875rem]" },
  lg: { mark: "h-16", words: "text-base" },
} as const;

export type BrandMarkSize = keyof typeof sizes;

type BrandMarkProps = {
  size?: BrandMarkSize;
  className?: string;
};

export function BrandMark({ size = "sm", className }: BrandMarkProps) {
  const { mark: markSize, words: wordSize } = sizes[size];
  return (
    <span className={cn("flex items-center gap-2", markSize, className)}>
      <Image src={mark} alt="" loading="eager" className="h-full w-auto" />
      {/* Three rows as tall as the cubes' rows, each word centered on its own. */}
      <span
        className={cn(
          "grid h-full grid-rows-3 items-center text-left leading-none font-semibold",
          wordSize,
        )}
      >
        {words.map((word) => (
          <span key={word.text} className={word.className}>
            {word.text}
          </span>
        ))}
      </span>
    </span>
  );
}
