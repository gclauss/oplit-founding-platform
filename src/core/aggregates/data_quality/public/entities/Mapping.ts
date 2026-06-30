import type { CanonicalFieldName } from "@/core/domains/stock/public/entities/StockPosition";
import type { Transform } from "@/core/domains/transforms/public/entities/Transform";

/** A single raw client record, as pasted by the FDE. Keys vary across rows and clients. */
export type RawRow = Record<string, unknown>;

/**
 * One raw column feeding a canonical field, with the explicit transform pipeline used to
 * clean its value. The pipeline is fully visible/editable — no opaque named rules.
 */
export type FieldSource = {
  sourceColumn: string;
  transforms: Transform[];
};

/** What to do when several present sources disagree after extraction. */
export type ConflictPolicy =
  | "flag" // keep the highest-priority value, but record a `source_conflict` diagnostic
  | "quarantine"; // do not pick a value; the field is left unresolved for human resolution

/**
 * Proposed mapping for a single canonical field. `sources` is **ordered by priority**:
 * `sources[0]` wins when several columns are present. A field can have several sources
 * because raw column names vary across rows (e.g. `item` and `sku_code` both carry the SKU).
 */
export type FieldMapping = {
  targetField: CanonicalFieldName;
  sources: FieldSource[];
  onConflict: ConflictPolicy;
  /** 0..1 — how confident the inference layer is in this mapping. */
  confidence: number;
  /** Human-readable rationale, surfaced to the FDE. */
  explanation: string;
};

/**
 * Full structured output of the inference layer: a self-contained, **executable** mapping
 * config. It is produced once (by AI or by hand) and then applied deterministically to any
 * number of rows with no further inference. See `MappingEngine.applyMapping`.
 */
export type MappingProposal = {
  fields: FieldMapping[];
  /** Raw columns that were not mapped to any canonical field. */
  unmappedColumns: string[];
  /** Number of raw rows the proposal was inferred from. */
  sampleRowCount: number;
};
