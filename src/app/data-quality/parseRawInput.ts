import type { RawRow } from "@/core/aggregates/data_quality/public/entities/Mapping";

export type ParseResult = { ok: true; rows: RawRow[] } | { ok: false; error: string };

/**
 * Parse the pasted raw input into rows. Input parsing (the textarea format) is a UI/adapter
 * concern and lives in the app layer, not in the core.
 *
 * Because the AI-assisted layer only needs the column NAMES (not perfectly valid JSON), we
 * are deliberately tolerant: strict JSON is tried first, then a "relaxed" pass that accepts
 * JS-style object literals (unquoted keys, single quotes, trailing commas). This mirrors how
 * a real LLM would happily ingest slightly broken input.
 */
export function parseRawInput(rawText: string): ParseResult {
  const trimmed = rawText.trim();
  if (!trimmed) return { ok: false, error: "Paste some rows first." };

  const value = tryParse(trimmed);
  if (value === PARSE_FAILED) {
    return {
      ok: false,
      error: "Could not read the input. Expected a list of rows (JSON or JS-style objects).",
    };
  }

  if (!Array.isArray(value)) {
    return { ok: false, error: "Expected a list of row objects (wrap them in [ ... ])." };
  }
  if (value.length === 0) {
    return { ok: false, error: "The list is empty — nothing to map." };
  }
  const allObjects = value.every(
    (r) => typeof r === "object" && r !== null && !Array.isArray(r),
  );
  if (!allObjects) {
    return { ok: false, error: "Every item must be a row object (key/value pairs)." };
  }

  return { ok: true, rows: value as RawRow[] };
}

const PARSE_FAILED = Symbol("parse_failed");

function tryParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    // fall through to the relaxed pass
  }
  try {
    return JSON.parse(relaxToJson(text));
  } catch {
    return PARSE_FAILED;
  }
}

/**
 * Best-effort relaxation of a JS-style object literal into valid JSON. Pragmatic, not a full
 * parser: it covers the common deviations (single quotes, unquoted keys, trailing commas).
 */
export function relaxToJson(text: string): string {
  return (
    text
      // single-quoted strings -> double-quoted
      .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, (_m, inner: string) => `"${inner.replace(/"/g, '\\"')}"`)
      // quote unquoted object keys:  { item: ... }  ->  { "item": ... }
      .replace(/([{,]\s*)([A-Za-z_$][\w$]*)(\s*:)/g, '$1"$2"$3')
      // drop trailing commas before } or ]
      .replace(/,(\s*[}\]])/g, "$1")
  );
}
