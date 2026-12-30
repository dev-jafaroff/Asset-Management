import { Roboto_Condensed } from "next/font/google";
import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { createQrCode, getLabelUrl } from "@/lib/labels/qr";
import { cn } from "@/lib/utils";

// The tag's font, with a plain 0 that is easy to tell from an 8.
const tagFont = Roboto_Condensed({ subsets: ["latin"], weight: "700" });

// Sizes in QR modules, the unit of the drawing.
// Light modules kept around the code, so scanners find its edges.
const QUIET_ZONE = 1;
// The tag's capital letters and digits are about this tall.
const TAG_FONT_SIZE = 7.5;
const TAG_CAP_HEIGHT = TAG_FONT_SIZE * 0.71;
// Between the code's quiet zone and the tag, and under the tag.
const TAG_GAP = 0.5;

// An asset's label as the old Snipe-IT labels: the QR code with the tag
// under it, stretched to exactly the code's width. One SVG, so it prints the
// same at any size: give it a width or a height. Black on white whatever the
// theme.
export function LabelArt({
  assetTag,
  className,
  style,
}: {
  assetTag: string;
  className?: string;
  style?: CSSProperties;
}) {
  const t = useTranslations("AssetPage");
  const { size, path } = createQrCode(getLabelUrl(assetTag));
  const tagBaseline = size + QUIET_ZONE + TAG_GAP + TAG_CAP_HEIGHT;
  const width = size + QUIET_ZONE * 2;
  const height = tagBaseline + QUIET_ZONE + QUIET_ZONE;

  return (
    <svg
      role="img"
      aria-label={t("labelOf", { tag: assetTag })}
      viewBox={`${-QUIET_ZONE} ${-QUIET_ZONE} ${width} ${height}`}
      className={cn("bg-white text-black", className)}
      style={style}
    >
      <path d={path} fill="#000" shapeRendering="crispEdges" />
      <text
        x={0}
        y={tagBaseline}
        textLength={size}
        lengthAdjust="spacingAndGlyphs"
        fontSize={TAG_FONT_SIZE}
        fill="#000"
        className={tagFont.className}
      >
        {assetTag}
      </text>
    </svg>
  );
}

// The label on a piece of white tape, as shown on the asset's page.
export function AssetLabel({
  assetTag,
  className,
}: {
  assetTag: string;
  className?: string;
}) {
  return (
    <div
      className={cn("inline-flex rounded-md border bg-white p-1.5", className)}
    >
      <LabelArt assetTag={assetTag} className="w-28" />
    </div>
  );
}
