// Brother P-touch tapes labels are printed on, from the browser with the
// Brother driver: PT-P710BT takes up to 24 mm, PT-P910BT up to 36 mm.
//
// Each label is one square page, the tape's width each way. In the
// printer's Printing preferences the paper size is the tape, the Length is
// the same and the orientation is Portrait: the label's sides are then the
// tape's edges, its top and bottom the cuts. The label is drawn as wide as
// labelWidth across the tape and centered; a larger tag only makes it
// longer along the tape.

export type Tape = {
  // Also the ?tape= value, e.g. "24".
  slug: string;
  // Shown in the tape choice.
  label: string;
  // In millimetres: the tape's width, and the label's across it.
  width: number;
  labelWidth: number;
  // The driver's name for the tape, its paper size and Length.
  driverSize: string;
};

export const tapes: readonly Tape[] = [
  {
    slug: "24",
    label: "24 mm (PT-P710BT)",
    width: 24,
    labelWidth: 15.5,
    driverSize: '0.94"',
  },
  // Not yet printed on.
  {
    slug: "36",
    label: "36 mm (PT-P910BT)",
    width: 36,
    labelWidth: 23.2,
    driverSize: '1.4"',
  },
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
