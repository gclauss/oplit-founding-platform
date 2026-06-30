# 9. Mapper output = records + graded diagnostics; source precedence & conflicts

- Date: 2026-06-30
- Status: Accepted

## Problem

Two needs surfaced while making the mapping executable:

1. A canonical field can be fed by several raw columns (`item`/`sku_code`, `warehouse`/`site`).
   When **both keys are present and disagree**, which one wins? And the disagreement itself is
   signal that must not be swallowed.
2. Applying a mapping to messy data is not a clean win/lose: values get normalized, some fail
   to parse, some are missing or negative. The caller needs to know *what happened*, with
   enough structure to drive a review UI and, later, quarantine decisions.

## Options considered

- **On conflict:** highest priority wins silently · highest priority wins **+ flag** · quarantine
  the field until a human resolves it.
- **Mapper output:** just the records (drop the rest) · records **plus a diagnostics log graded
  by severity**.

## Decision

- Sources are **ordered by priority** (`sources[0]` wins). Default conflict policy is **flag**:
  keep the priority winner *and* emit a `source_conflict` diagnostic. `quarantine` is available
  per field (leaves the field unset, emits an error).
- `applyMapping` returns `{ rows, diagnostics, summary }`. Each diagnostic has a **severity**
  (`info`/`warning`/`error`) and a **code**: `auto_normalized` (info), `source_conflict` (warn),
  `parse_failed` / `missing_value` / `negative_value` (error). The clean dataset is the subset of
  rows whose record is complete and free of error-level diagnostics.

## Why

Priority + flag keeps the data flowing while preserving traceability of cross-column
inconsistencies — exactly what an FDE needs to trust the result. A graded log (rather than a
bare result) is the foundation for the human review workflow and for monitoring data quality at
scale; severities let the UI and future alerting triage at a glance.

## Consequences

The mapper is the **deterministic heart** of the pipeline: pure, no AI, fully tested. The
diagnostics taxonomy is mapping-level only — business validation (e.g. "zero demand is
suspicious") is a separate later concern. The review domain (accept/reject/quarantine persisted)
builds on these diagnostics next.
