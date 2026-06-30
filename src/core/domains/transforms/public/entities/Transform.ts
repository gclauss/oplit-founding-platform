/**
 * A `Transform` is one explicit, deterministic step that turns a raw value into a cleaner
 * value. Transforms are pure (code/regex only) and carry their own parameters, so a mapping
 * config built once can be applied to millions of rows with **no AI at runtime**.
 *
 * A field source's cleaning is an ordered list of transforms (a pipeline). Every step is
 * visible and editable — there are no opaque named rules.
 */
export type Transform =
  | { op: "trim" }
  | { op: "upper" }
  | { op: "lower" }
  /** Remove every occurrence of each character in `chars`, e.g. `"-_ "` strips dashes/underscores/spaces. */
  | { op: "stripChars"; chars: string }
  /** Literal find/replace. `all` replaces every occurrence, otherwise only the first. */
  | { op: "replace"; from: string; to: string; all: boolean }
  /** Regex find/replace, e.g. insert a dash between letters and digits: `([A-Z])(\d)` → `$1-$2`. */
  | { op: "regexReplace"; pattern: string; replacement: string; flags: string }
  /**
   * Extract a number from a noisy string. Removes the thousand separator, normalizes the
   * decimal separator, then reads the first numeric token: `"120 units"`→120, `"1,200"`→1200,
   * `"300 units/week"`→300, `"3w"`→3. Fails when no number is present (`"four"`).
   */
  | { op: "extractNumber"; thousandSeparator: string | null; decimalSeparator: string }
  /** Fail if the (numeric) value is negative — keeps `-20` out of the clean dataset. */
  | { op: "rejectNegative" }
  /** Map a spelled-out number via an explicit dictionary, e.g. `{ four: 4 }`. Fails if absent. */
  | { op: "wordToNumber"; dictionary: Record<string, number> };

export type TransformOp = Transform["op"];

/** Metadata for the UI palette / explanations. `safe` = suitable for automatic application. */
export const TRANSFORM_META: Record<TransformOp, { label: string; description: string; safe: boolean }> = {
  trim: { label: "Trim", description: "Remove surrounding whitespace.", safe: true },
  upper: { label: "Uppercase", description: "Uppercase the string.", safe: true },
  lower: { label: "Lowercase", description: "Lowercase the string.", safe: true },
  stripChars: {
    label: "Strip chars",
    description: 'Remove each listed character, e.g. "-_ " on "A-123" → "A123".',
    safe: true,
  },
  replace: { label: "Replace", description: "Literal find/replace.", safe: true },
  regexReplace: {
    label: "Regex replace",
    description: 'Regex find/replace, e.g. "([A-Z])(\\d)" → "$1-$2" turns "DC02" into "DC-02".',
    safe: true,
  },
  extractNumber: {
    label: "Extract number",
    description: 'Read a number out of a noisy string: "120 units" → 120, "1,200" → 1200.',
    safe: true,
  },
  rejectNegative: {
    label: "Reject negative",
    description: "Fail if the number is negative (do not silently keep it).",
    safe: true,
  },
  wordToNumber: {
    label: "Word → number",
    description: 'Map a spelled-out number via a dictionary, e.g. "four" → 4. Off by default.',
    safe: false,
  },
};

/** A short, human-readable one-liner for a transform (used as a chip label in the UI). */
export function describeTransform(t: Transform): string {
  switch (t.op) {
    case "stripChars":
      return `stripChars("${t.chars}")`;
    case "replace":
      return `replace("${t.from}"→"${t.to}")`;
    case "regexReplace":
      return `regexReplace(/${t.pattern}/${t.flags}→"${t.replacement}")`;
    case "extractNumber":
      return `extractNumber(${t.thousandSeparator ? `thousands="${t.thousandSeparator}"` : "no-thousands"})`;
    case "wordToNumber":
      return `wordToNumber(${Object.keys(t.dictionary).length} words)`;
    default:
      return t.op;
  }
}
