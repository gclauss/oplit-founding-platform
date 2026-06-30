# Architecture Decision Records

One decision per file. Filename = `YYYY-MM-DD_NN_slug.md`. Each record states the **problem**,
the **options considered** (when there were several), the **decision**, and **why** — including,
honestly, the decisions whose rationale is "Geoffroy decided" plus the reasoning we endorsed.

## Index

| # | Decision | Driver |
|---|----------|--------|
| [01](2026-06-30_01_framework-nextjs.md) | Framework — Next.js (App Router) | Proposed by Geoffroy, justified |
| [02](2026-06-30_02_hexagonal-core.md) | Hexagonal core in TS, mirroring the architecture Geoffroy is used to work with | **Geoffroy directive** |
| [03](2026-06-30_03_ai-inference-offline-mock.md) | AI inference = port + curated offline answer | **Geoffroy directive**, justified |
| [04](2026-06-30_04_build-ai-prompt.md) | Build the AI prompt even if unsent | My call |
| [05](2026-06-30_05_input-format-json.md) | Input format = JSON paste | Geoffroy chose (options weighed) |
| [06](2026-06-30_06_tolerant-input-parsing.md) | Tolerant relaxed-JSON parsing | Prompted by Geoffroy's feedback |
| [07](2026-06-30_07_mapping-editable-proposal-scope.md) | Editable mapping proposal; transform deferred | Agreed phased plan _(superseded in part by 08/09)_ |
| [08](2026-06-30_08_extraction-transform-pipeline.md) | Extraction rules = composable transform pipelines | **Geoffroy directive**, justified |
| [09](2026-06-30_09_mapper-diagnostics-and-source-precedence.md) | Mapper output = records + graded diagnostics; source precedence & conflicts | **Geoffroy directive** |

## Platform framing (the brief's ADR questions)

- **What belongs in the generic platform layer?** The canonical model, validation, the issue
  taxonomy & extraction rules, the review lifecycle, the `MappingInferer` port, and the pipeline
  orchestration.
- **What belongs in client-specific mapping?** The column → canonical-field mapping for a given
  client format. Today this knowledge is embedded in the offline AI answer
  ([03](2026-06-30_03_ai-inference-offline-mock.md)); its planned home is
  `src/core/infrastructure/clients/`, so a new format is added without touching the domain.
- **What belongs in the domain model?** `StockPosition` and its field specs
  (`src/core/domains/stock`) — the single source of truth for the target shape; no client column
  names leak in.
- **Which corrections are deterministic vs human-reviewed?** Safe normalizations (units,
  separators, SKU/location casing) are deterministic but still shown for accept/reject; unsafe
  cases (missing SKU, negative stock, the word "four") are never auto-applied — flagged or
  quarantined.
- **What did we intentionally not abstract?** No DB/repository beyond an in-memory store, no
  multi-client registry yet, no import-rule enforcement, no CSV parser
  ([05](2026-06-30_05_input-format-json.md)).
- **What's required for production?** Real LLM behind the port with schema-validated output;
  persisted state + accept/reject audit trail; enforced import boundaries; robust input parsing
  (CSV/Excel); the full downstream pipeline (validation → issues → fixes → clean dataset).
