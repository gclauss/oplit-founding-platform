# 7. Mapping is an editable proposal; value transformation deferred

- Date: 2026-06-30
- Status: Superseded in part — the editable-proposal stands, but value transformation is no
  longer deferred: it is implemented deterministically in [08](2026-06-30_08_extraction-transform-pipeline.md)
  and [09](2026-06-30_09_mapper-diagnostics-and-source-precedence.md). The opaque
  `ExtractionRule` kinds described here are replaced by transform pipelines.

## Problem

How far does the first slice go? The full product is raw → mapping → clean values → validation
→ issues → fixes → accept/reject → clean dataset. Shipping all of it at once is a lot.

## Options considered

- **Full pipeline now** — map, apply rules, validate, detect issues and review in one slice.
- **Stop at an editable mapping proposal** — propose the mapping, let the FDE adjust it, and
  defer actually transforming values to a later phase.

## Decision

Stop at an editable mapping proposal. An `ExtractionRule` is an **identifier + metadata** only;
applying it to produce `StockPosition` records is Phase 2. Edit depth = change a field's source
column(s) and rule (Geoffroy chose real editing over read-only).

## Why

Agreed phased plan with Geoffroy: ship a small, demoable vertical slice first and validate the
core abstraction (the mapping proposal) before building the cleaning/validation/review layers
on top of it.

## Consequences

The extraction-rule taxonomy (`direct`, `toNumber`, `stripUnits`, `normalizeSku`,
`normalizeLocation`, `wordToNumber`) is fixed early so the cleaning phase implements each
transformation against a stable contract. Domains `quality` and `review` from
[backend.md](../backend.md) are not implemented yet.
