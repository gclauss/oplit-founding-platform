import { CANONICAL_FIELDS } from "@/core/domains/stock/public/entities/StockPosition";
import type { RawRow } from "@/core/aggregates/data_quality/public/entities/Mapping";

/**
 * Builds the system prompt that WOULD be sent to an LLM to infer the mapping. The offline
 * adapter does not actually call a model, but constructing the prompt keeps the seam
 * explicit: this is exactly where the AI intervenes, and what it is allowed to see.
 *
 * Exported so it can be displayed in the UI ("show the prompt") and reused verbatim the day
 * a real model is plugged in.
 */
export function buildMappingPrompt(rawRows: RawRow[]): string {
  const canonicalSpec = CANONICAL_FIELDS.map(
    (f) => `- ${f.name} (${f.type}): ${f.description}`,
  ).join("\n");

  const columns = collectColumns(rawRows);
  const sample = JSON.stringify(rawRows.slice(0, 5), null, 2);

  return [
    "You are a data-mapping assistant for the Oplit platform.",
    "Map the heterogeneous raw client columns onto the canonical StockPosition model.",
    "",
    "Canonical target fields:",
    canonicalSpec,
    "",
    "Rules:",
    "- A canonical field may be fed by several raw columns (column names vary across rows).",
    "- For each source, pick a deterministic extraction rule (direct, toNumber, stripUnits,",
    "  normalizeSku, normalizeLocation, wordToNumber).",
    "- Only propose SAFE auto-fixes. Ambiguous conversions (e.g. the word \"four\") must be",
    "  flagged with lower confidence, never silently applied.",
    "- Return, per field: sources (column + rule), a confidence in [0,1] and an explanation.",
    "",
    `Raw columns seen: ${columns.join(", ")}`,
    "Sample rows:",
    sample,
  ].join("\n");
}

/** Union of all keys across the raw rows (rows are heterogeneous). */
export function collectColumns(rawRows: RawRow[]): string[] {
  const seen = new Set<string>();
  for (const row of rawRows) {
    for (const key of Object.keys(row)) seen.add(key);
  }
  return [...seen];
}
