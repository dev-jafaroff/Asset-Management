import { createQrCode, getLabelUrl } from "@/lib/labels/qr";
import { cn } from "@/lib/utils";

// Sizes in QR modules, the unit of the drawing.
// Light modules kept around the code, so scanners find its edges.
const QUIET_ZONE = 1;
// The tag's capital letters and digits are about this tall.
const TAG_FONT_SIZE = 5;
const TAG_CAP_HEIGHT = TAG_FONT_SIZE * 0.72;
// Between the code's quiet zone and the tag, and under the tag.
const TAG_GAP = 0.5;

// An asset's label as printed, as the old Snipe-IT labels: the QR code with
// the tag under it, stretched to exactly the code's width. One SVG, so it
// prints at any size the same way. Black on white whatever the theme.
export function AssetLabel({
  assetTag,
  className,
}: {
  assetTag: string;
  className?: string;
}) {
  const { size, path } = createQrCode(getLabelUrl(assetTag));
  const tagBaseline = size + QUIET_ZONE + TAG_GAP + TAG_CAP_HEIGHT;
  const width = size + QUIET_ZONE * 2;
  const height = tagBaseline + QUIET_ZONE + QUIET_ZONE;

  return (
    <div
      className={cn(
        "inline-flex rounded-md border bg-white p-1.5 text-black",
        className,
      )}
    >
      <svg
        role="img"
        aria-label={`Label of ${assetTag}`}
        viewBox={`${-QUIET_ZONE} ${-QUIET_ZONE} ${width} ${height}`}
        className="w-28"
      >
        <path d={path} fill="#000" shapeRendering="crispEdges" />
        <text
          x={0}
          y={tagBaseline}
          textLength={size}
          lengthAdjust="spacingAndGlyphs"
          fontSize={TAG_FONT_SIZE}
          fontWeight={700}
          fill="#000"
          className="font-mono"
        >
          {assetTag}
        </text>
      </svg>
    </div>
  );
}
