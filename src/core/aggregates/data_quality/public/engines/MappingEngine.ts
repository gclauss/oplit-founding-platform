import type {
  CanonicalFieldName,
  StockPosition,
} from "@/core/domains/stock/public/entities/StockPosition";
import { applyTransforms } from "@/core/domains/transforms/public/engines/TransformExecutor";
import type { MappingProposal, RawRow } from "../entities/Mapping";
import {
  SEVERITY_BY_CODE,
  type DiagnosticCode,
  type MappedRow,
  type MappingDiagnostic,
  type MappingResult,
  type Severity,
} from "../entities/MappingDiagnostic";
import type { MappingInferer } from "../port/MappingInferer";

/**
 * Orchestrates the two halves of the workbench:
 *  - `proposeMapping` — the AI-assisted inference step (via the {@link MappingInferer} port).
 *  - `applyMapping` — the **deterministic** step: run the mapping config over raw rows with
 *    pure transforms (no AI), producing canonical records plus a graded diagnostics log.
 *
 * `applyMapping` is what scales to millions of rows: no token is spent per row.
 */
export class MappingEngine {
  constructor(private readonly inferer: MappingInferer) {}

  proposeMapping(rawRows: RawRow[]): Promise<MappingProposal> {
    return this.inferer.inferMapping(rawRows);
  }

  applyMapping(rawRows: RawRow[], proposal: MappingProposal): MappingResult {
    const rows = rawRows.map((row, index) => mapRow(row, index, proposal));
    const diagnostics = rows.flatMap((r) => r.diagnostics);
    return {
      rows,
      diagnostics,
      summary: {
        errors: diagnostics.filter((d) => d.severity === "error").length,
        warnings: diagnostics.filter((d) => d.severity === "warning").length,
        infos: diagnostics.filter((d) => d.severity === "info").length,
      },
    };
  }
}

function mapRow(row: RawRow, index: number, proposal: MappingProposal): MappedRow {
  const record: Partial<StockPosition> = {};
  const diagnostics: MappingDiagnostic[] = [];
  const push = (
    code: DiagnosticCode,
    opts: { severity?: Severity; targetField?: CanonicalFieldName; sourceColumn?: string; message: string },
  ) =>
    diagnostics.push({
      severity: opts.severity ?? SEVERITY_BY_CODE[code],
      code,
      rowIndex: index,
      targetField: opts.targetField,
      sourceColumn: opts.sourceColumn,
      message: opts.message,
    });

  for (const field of proposal.fields) {
    // Evaluate present sources in priority order (field.sources[0] is highest priority).
    const successes: { col: string; raw: unknown; value: string | number }[] = [];
    const failures: { col: string; raw: unknown; reason: string }[] = [];
    for (const source of field.sources) {
      if (!isPresent(row, source.sourceColumn)) continue;
      const raw = row[source.sourceColumn];
      const outcome = applyTransforms(raw, source.transforms);
      if (outcome.ok) successes.push({ col: source.sourceColumn, raw, value: outcome.value });
      else failures.push({ col: source.sourceColumn, raw, reason: outcome.reason });
    }

    if (successes.length + failures.length === 0) {
      push("missing_value", {
        targetField: field.targetField,
        message: `No source column present for "${field.targetField}".`,
      });
      continue;
    }

    if (successes.length === 0) {
      for (const f of failures) {
        push(codeForReason(f.reason), {
          targetField: field.targetField,
          sourceColumn: f.col,
          message: `${field.targetField}: ${f.reason}.`,
        });
      }
      continue;
    }

    const winner = successes[0]!;

    // Conflict: several present sources produced different values.
    const distinct = new Set(successes.map((s) => `${typeof s.value}:${s.value}`));
    if (distinct.size > 1) {
      const detail = successes.map((s) => `${s.col}=${JSON.stringify(s.value)}`).join(", ");
      if (field.onConflict === "quarantine") {
        push("source_conflict", {
          severity: "error",
          targetField: field.targetField,
          message: `Conflicting values, field quarantined: ${detail}.`,
        });
        continue; // leave the field unset
      }
      push("source_conflict", {
        targetField: field.targetField,
        sourceColumn: winner.col,
        message: `Sources disagree (${detail}); kept "${winner.col}".`,
      });
    }

    (record as Record<CanonicalFieldName, unknown>)[field.targetField] = winner.value;

    if (String(winner.raw).trim() !== String(winner.value)) {
      push("auto_normalized", {
        targetField: field.targetField,
        sourceColumn: winner.col,
        message: `${field.targetField}: ${JSON.stringify(winner.raw)} → ${JSON.stringify(winner.value)}.`,
      });
    }

    // A present source failed but another resolved the field — record it, downgraded to warning.
    for (const f of failures) {
      push(codeForReason(f.reason), {
        severity: "warning",
        targetField: field.targetField,
        sourceColumn: f.col,
        message: `${field.targetField}: ${f.reason} (another source was used).`,
      });
    }
  }

  return { index, record, diagnostics };
}

function isPresent(row: RawRow, column: string): boolean {
  if (!(column in row)) return false;
  const v = row[column];
  if (v === undefined || v === null) return false;
  if (typeof v === "string" && v.trim() === "") return false;
  return true;
}

function codeForReason(reason: string): DiagnosticCode {
  return reason.startsWith("negative") ? "negative_value" : "parse_failed";
}
