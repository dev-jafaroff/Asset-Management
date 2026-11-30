// Brother P-touch tapes labels are printed on, from the browser with the
// Brother driver: PT-P710BT takes up to 24 mm, PT-P910BT up to 36 mm. A
// tape is wider than what the printer can print on it; the label is drawn
// as tall as that printable height and centered on the tape.

export type Tape = {
  // Also the ?tape= value, e.g. "24".
  slug: string;
  // Shown in the tape choice.
  label: string;
  // In millimetres.
  width: number;
  printable: number;
};

export const tapes: readonly Tape[] = [
  { slug: "24", label: "24 mm (PT-P710BT)", width: 24, printable: 18 },
  { slug: "36", label: "36 mm (PT-P910BT)", width: 36, printable: 27 },
];

export const DEFAULT_TAPE = tapes[0];

// Unknown or missing values fall back to the default tape.
export function getTape(slug: string | undefined): Tape {
  return tapes.find((tape) => tape.slug === slug) ?? DEFAULT_TAPE;
}

// ─── Print page ──────────────────────────────────────────────────────────────

export const LABEL_PRINT_PATH = "/assets/labels";
export const LABEL_ID_PARAM = "id";
export const LABEL_TAPE_PARAM = "tape";

// The print page for some assets, e.g. "/assets/labels?id=7&id=9&tape=36".
export function getLabelPrintPath(
  assetIds: number[],
  tape: Tape = DEFAULT_TAPE,
): string {
  const query = new URLSearchParams(
    assetIds.map((id) => [LABEL_ID_PARAM, String(id)]),
  );
  if (tape !== DEFAULT_TAPE) query.set(LABEL_TAPE_PARAM, tape.slug);
  return `${LABEL_PRINT_PATH}?${query}`;
}
