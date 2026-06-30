# 8. Extraction rules = composable transform pipelines

- Date: 2026-06-30
- Status: Accepted (supersedes the opaque rule kinds from [07](2026-06-30_07_mapping-editable-proposal-scope.md))

## Problem

The first model represented an extraction rule as an opaque string (`normalizeSku`,
`stripUnits`, …). Geoffroy's objection: it is not clear what such a rule *does* — does
"Normalize SKU" strip `-` and `_`? how would one implement it? Rules must be **explicit and
configurable**, and they must run as **pure code/regex with no AI at apply-time**: the AI
proposes a mapping once, but mapping millions of rows must not spend a token per row.

## Options considered

- **Parameterized primitives typed by target** — one `StringRule` and one `NumberRule`, each
  with explicit fields. Clean typing, but two shapes and a `regexReplace[]` sub-list that is
  really a mini-pipeline anyway.
- **Uniform transform pipeline** — each source is an ordered list of small, explicit
  `Transform` steps (`trim`, `upper`, `stripChars{chars}`, `regexReplace{pattern,replacement,
  flags}`, `extractNumber{thousandSeparator,…}`, `rejectNegative`, `wordToNumber{dictionary}`),
  each a pure function/regex.

## Decision

Uniform transform pipeline (Geoffroy's choice). `FieldSource = { sourceColumn, transforms:
Transform[] }`. Transforms live in a dedicated standardized domain
`src/core/domains/transforms/` (types + a pure `applyTransforms` executor). The old named
rules become pre-filled pipelines authored by the mock, e.g. SKU = `[trim, upper,
stripChars("-_ ")]`, location = `[upper, regexReplace("[_ ]","-"), regexReplace("([A-Z])(\d)",
"$1-$2")]` (the second regex is what turns `dc02` into `DC-02`).

## Why

Every step is visible and editable in the UI — nothing is hidden behind a name. The pipeline
is uniform across string and number fields and composes arbitrarily. Crucially the whole
config is **executable without AI**, so it scales to millions of rows. A real LLM would emit
the same JSON config; the executor never changes.

## Consequences

A transform can fail (e.g. `extractNumber` on `"four"`, `rejectNegative` on `-20`); failures
are surfaced as diagnostics by the mapper (see [09](2026-06-30_09_mapper-diagnostics-and-source-precedence.md)).
The transform set is intentionally small and will grow as new client data demands.
`wordToNumber` exists but ships **disabled** (empty dictionary) so `"four"` is flagged, not
silently converted — matching the brief.
