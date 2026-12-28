import type { CSSProperties } from "react";
import { Badge } from "@/components/ui/badge";
import type { DisplayStatus } from "@/lib/assets/format";
import { cn, getColorTone, type ColorTone } from "@/lib/utils";

// Status colors are admin-editable data, so the color is passed in as a CSS
// variable; all styling stays in the class names.
function statusColorVariable(color: string): CSSProperties {
  return { "--status-color": color } as CSSProperties;
}

// A thin edge around a color that would vanish into the theme's background:
// black in dark mode, yellow in light mode. Swatches, dots and bar parts of
// any admin color use it.
const colorEdgeClassNames: Record<NonNullable<ColorTone>, string> = {
  dark: "dark:ring-1 dark:ring-white/50",
  light: "ring-1 ring-black/25 dark:ring-0",
};

export function getColorEdgeClassName(color: string): string | undefined {
  const tone = getColorTone(color);
  return tone ? colorEdgeClassNames[tone] : undefined;
}

// A badge is a tint of its color with text in that color. Where that would
// not read, the tint gives way: a dark color in dark mode keeps its text on
// a light tint of it, a light color in light mode gets darker text.
const badgeToneClassNames: Record<NonNullable<ColorTone>, string> = {
  dark: "dark:bg-[color-mix(in_oklch,var(--status-color)_15%,white)]",
  light:
    "bg-(--status-color)/20 text-[color-mix(in_oklch,var(--status-color),black_45%)] dark:bg-(--status-color)/10 dark:text-(--status-color)",
};

export function StatusDot({ color }: { color: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "size-1.5 shrink-0 rounded-full bg-(--status-color)",
        getColorEdgeClassName(color),
      )}
      style={statusColorVariable(color)}
    />
  );
}

export function StatusBadge({ status }: { status: DisplayStatus }) {
  const tone = getColorTone(status.color);
  return (
    <Badge
      className={cn(
        "bg-(--status-color)/10 text-(--status-color)",
        tone && badgeToneClassNames[tone],
      )}
      style={statusColorVariable(status.color)}
    >
      <StatusDot color={status.color} />
      {status.label}
    </Badge>
  );
}
