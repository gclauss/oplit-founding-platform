# 3. AI-assisted inference — a port with an offline, curated answer

- Date: 2026-06-30
- Status: Accepted

## Problem

No external LLM API is allowed, yet the architecture must make clear *where* AI intervenes and
keep deterministic validation separate from it. The genuinely AI-shaped task is inferring how
heterogeneous raw columns map onto the canonical `StockPosition` concepts. How do we mock it?

## Options considered

- **Generic heuristic engine** — alias dictionaries + fuzzy string matching that "discovers"
  the mapping for arbitrary input. Looks generic, but is really a hand-tuned heuristic
  pretending to be AI, and would still only work well on inputs we anticipated.
- **Curated offline answer behind a port** — a single `MappingInferer` port whose offline
  adapter returns the mapping that an LLM (Claude) would actually produce for the exercise
  dataset, adapted to the columns present in the input.

## Decision

`MappingInferer` port + `OfflineMappingInferer` returning the curated answer. It filters
sources to columns actually present and recomputes `unmappedColumns`.

## Why

**Directed by Geoffroy** — "j'aimerais que le mock retourne ce que tu retournerais toi si on te
posait la question avec les données proposées dans l'exercice." Rationale we agreed on: this is
*more honest* about being mocked than a fake-generic fuzzy engine — the app openly works
offline "only" for this dataset. The port stays generic, so swapping in a real LLM later is a
one-file change, and everything downstream (validation, fixes, lifecycle) remains deterministic
and human-reviewable.

## Consequences

The mapping does not generalize to unseen datasets — by design. The seam for a real model is
the `MappingInferer` port; its real implementation must return schema-validated output.
