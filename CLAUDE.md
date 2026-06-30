# Oplit — Copilot Data Quality Workbench · agent working memory

My working memory for this repo. The user does not read this — I write and read it. Keep it
short and **point to existing files instead of repeating them** (save tokens).

This is a technical-case app (`Technical_Case - Founding_Platform_Engineer - Oplit.pdf`):
map messy raw client data onto the canonical `StockPosition` model, AI-assisted, with human review.

## Where to look (don't re-derive)

| Topic | File |
|------|------|
| Product brief | `Technical_Case - Founding_Platform_Engineer - Oplit.pdf` (root) |
| How to run / use / extend | [README.md](README.md) |
| Architecture overview + pipeline | [architecture/summary.md](architecture/summary.md) |
| Backend (hexagonal layout, ports, import rules, tests) | [architecture/backend.md](architecture/backend.md) |
| Frontend (App Router, SSR, Server Actions) | [architecture/frontend.md](architecture/frontend.md) |
| Quality (YAGNI/SOLID/SSOT/KISS, TDD, determinism vs review) | [architecture/quality.md](architecture/quality.md) |
| Decisions log | [architecture/adr/](architecture/adr/) — 1 decision/file, `YYYY-MM-DD_NN_slug.md`; index + brief's ADR answers in [adr/README.md](architecture/adr/README.md) |

## Stack & commands

Next.js 15 (App Router) + React 19 + TS strict, Vitest. Single app: `src/core/` (hexagonal,
no `next`/`react` import) + `src/app/` (SSR). Path alias `@/* → src/*`. Tests mirror `src/`
under `tests/`.

- `npm run dev` → http://localhost:3000/data-quality · `npm test` · `npm run typecheck` · `npm run build`

## Current status

**Done & verified** (typecheck clean, 24 tests green, build ok). Flow: paste raw →
`proposeMappingAction` → `MappingEngine.proposeMapping` (via `OfflineMappingInferer`) → editable
mapping config → `applyMappingAction` → `MappingEngine.applyMapping` (**deterministic, no AI**)
→ canonical records + graded diagnostics log. UI shows editable transform pipelines, source
priority, transformed records table + diagnostics.

**Not built yet** (roadmap in README): business issue detection (zero demand, near-duplicates),
persisted accept/reject/quarantine `review` domain, clean dataset export. Domains
`quality`/`review` from backend.md not implemented yet.

## Non-obvious facts (would otherwise re-discover)

- **Extraction rules = composable transform pipelines** (`domains/transforms`): each `FieldSource`
  has `transforms: Transform[]`, applied by the pure `applyTransforms` executor. No opaque rule
  names anymore. ADR #8.
- **Mapper output = records + diagnostics** (`MappingEngine.applyMapping`, `MappingDiagnostic.ts`):
  severities info/warning/error; codes auto_normalized / source_conflict / parse_failed /
  missing_value / negative_value. Sources are **priority-ordered** (sources[0] wins), conflict
  policy `flag` (default) or `quarantine`. ADR #9. Deterministic — no AI at apply-time.
- **Mock AI = curated canned answer for THE exercise dataset**, not a generic engine
  (`OfflineMappingInferer`), now emitting explicit pipelines. Filters sources to present columns. ADR #3.
- **Input parsing is deliberately tolerant** (`src/app/data-quality/parseRawInput.ts`): strict
  JSON then a regex "relax" pass. The user pastes JS-style object literals — keep it tolerant. ADR #6.
- **Import rules are intent-only**, no enforcement tooling yet (ADR for this was dropped; intent
  lives in backend.md/frontend.md).
- `buildMappingPrompt` builds the real system prompt but the mock ignores it (shows the AI seam). ADR #4.

## Working rules

- **Project memory lives HERE**, not in the global MEMORY.md system. Append lessons/decisions
  as I get them. Significant technical choices → a new ADR file (one decision per file,
  `architecture/adr/YYYY-MM-DD_NN_slug.md`, format: problem → options → decision → why), and add
  a row to `architecture/adr/README.md`.
- **No new dependencies without explicit approval** (deps in `package.json`).
- Tests mirror `src/`. After changes: `npm run typecheck` + `npm test` should stay green.
- A `next dev` server may already be running in background on port 3000 — check before starting another.
