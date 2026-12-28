export { cn } from "cn";

// Dates are shown in the office time zone, whatever zone the server runs in.
const APP_LOCALE = "en-GB";
const APP_TIME_ZONE = "Asia/Baku";

const dateFormat = new Intl.DateTimeFormat(APP_LOCALE, {
  dateStyle: "medium",
  timeZone: APP_TIME_ZONE,
});

const dateTimeFormat = new Intl.DateTimeFormat(APP_LOCALE, {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: APP_TIME_ZONE,
});

// formatDate(date) → "14 Mar 2025"
export function formatDate(date: Date): string {
  return dateFormat.format(date);
}

// formatDateTime(date) → "2 Nov 2026, 09:14"
export function formatDateTime(date: Date): string {
  return dateTimeFormat.format(date);
}

// Year first, so files (e.g. CSV exports) sort by date as text.
const sortableDateFormat = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "short",
  timeZone: APP_TIME_ZONE,
});

const sortableDateTimeFormat = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: APP_TIME_ZONE,
});

// formatSortableDate(date) → "2025-03-14"
export function formatSortableDate(date: Date): string {
  return sortableDateFormat.format(date);
}

// formatSortableDateTime(date) → "2026-11-02 09:14"
export function formatSortableDateTime(date: Date): string {
  return sortableDateTimeFormat.format(date);
}

const relativeTimeFormat = new Intl.RelativeTimeFormat(APP_LOCALE, {
  numeric: "auto",
});

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// Largest unit first; a unit is used once the gap reaches its size.
const relativeTimeUnits: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * DAY],
  ["month", 30 * DAY],
  ["day", DAY],
  ["hour", HOUR],
  ["minute", MINUTE],
];

// formatRelativeTime(date) → "2 hours ago", "yesterday", "in 3 days"
export function formatRelativeTime(date: Date, now: Date = new Date()): string {
  const diff = date.getTime() - now.getTime();
  for (const [unit, size] of relativeTimeUnits) {
    if (Math.abs(diff) >= size) {
      return relativeTimeFormat.format(Math.trunc(diff / size), unit);
    }
  }
  return "just now";
}

// Whole days between two dates, e.g. to see how long ago something happened.
export function daysBetween(from: Date, to: Date): number {
  return Math.floor((to.getTime() - from.getTime()) / DAY);
}

// formatDuration(4200) → "4s", formatDuration(125000) → "2m 5s"
export function formatDuration(ms: number): string {
  const seconds = Math.max(1, Math.round(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  return minutes > 0 ? `${minutes}m ${seconds % 60}s` : `${seconds}s`;
}

// formatCount(3, "asset") → "3 assets", formatCount(1, "asset") → "1 asset"
export function formatCount(
  count: number,
  singular: string,
  plural = `${singular}s`,
): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

// formatAge(purchaseDate) →"3 years 7 months", "5 months", "under a month"
export function formatAge(since: Date, now: Date = new Date()): string {
  const months =
    (now.getFullYear() - since.getFullYear()) * 12 +
    (now.getMonth() - since.getMonth()) -
    (now.getDate() < since.getDate() ? 1 : 0);
  if (months < 1) return "under a month";

  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [
    years > 0 && formatCount(years, "year"),
    rest > 0 && formatCount(rest, "month"),
  ]
    .filter(Boolean)
    .join(" ");
}

// getInitials("Aysel Huseynova") → "AH"
export function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}

// ─── Colors ──────────────────────────────────────────────────────────────────

// How much light a "#RRGGBB" or "#RGB" color gives, from 0 (black) to 1
// (white): the WCAG relative luminance. Null for anything else.
function getLuminance(color: string): number | null {
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(color.trim())?.[1];
  if (!hex) return null;
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
  const [r, g, b] = [0, 2, 4].map((start) => {
    const channel = parseInt(full.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Colors chosen by admins (status colors) that fade into a background:
// "dark" ones, e.g. black, into the dark theme's cards (#292929), "light"
// ones, e.g. yellow, into the light theme's white. Both are under about
// 2:1 contrast with that background; any other color is null.
export type ColorTone = "dark" | "light" | null;

export function getColorTone(color: string): ColorTone {
  const luminance = getLuminance(color);
  if (luminance === null) return null;
  if (luminance < 0.1) return "dark";
  if (luminance > 0.6) return "light";
  return null;
}
