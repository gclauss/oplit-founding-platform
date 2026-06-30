import type { StockPosition, CanonicalFieldName } from "@/core/domains/stock/public/entities/StockPosition";

export type Severity = "info" | "warning" | "error";

/**
 * The taxonomy of things the deterministic mapper can report. Mapping-level only — business
 * validation (zero demand suspicious, etc.) belongs to a later issue-detection phase.
 */
export type DiagnosticCode =
  | "auto_normalized" // info  — a transform changed the value, e.g. "dc02" → "DC-02"
  | "source_conflict" // warn  — present sources disagree; the priority winner was kept
  | "parse_failed" // error — no source produced a value (e.g. "four")
  | "missing_value" // error — no source present, or the value was empty (e.g. empty SKU)
  | "negative_value"; // error — rejectNegative fired (e.g. -20)

export const SEVERITY_BY_CODE: Record<DiagnosticCode, Severity> = {
  auto_normalized: "info",
  source_conflict: "warning",
  parse_failed: "error",
  missing_value: "error",
  negative_value: "error",
};

export type MappingDiagnostic = {
  severity: Severity;
  code: DiagnosticCode;
  rowIndex: number;
  targetField?: CanonicalFieldName;
  sourceColumn?: string;
  message: string;
};

/** A raw row after mapping: the (partial) canonical record plus its diagnostics. */
export type MappedRow = {
  index: number;
  record: Partial<StockPosition>;
  diagnostics: MappingDiagnostic[];
};

/**
 * The output of the mapper: not just records, but a graded **diagnostics log**. A row is only
 * part of the clean canonical dataset when its record is complete and free of error-level
 * diagnostics.
 */
export type MappingResult = {
  rows: MappedRow[];
  /** All diagnostics across all rows, flattened (for a sortable log view). */
  diagnostics: MappingDiagnostic[];
  summary: { errors: number; warnings: number; infos: number };
};
