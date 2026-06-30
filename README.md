# Copilot Data Quality Workbench

An AI-assisted workbench that helps a Forward Deployed Engineer (FDE) turn messy, raw client
data into a clean canonical [`StockPosition`](src/core/domains/stock/public/entities/StockPosition.ts)
dataset: inspect raw rows, let an AI-assisted layer **propose a mapping** to the canonical Oplit
model, then review and adjust it.

> **Status.** Implemented: paste raw data → propose an editable mapping → **apply it
> deterministically** (pure transforms, no AI) to get canonical records plus a graded
> diagnostics log. Still to come: business issue detection and the persisted accept/reject /
> quarantine review workflow + clean dataset export. See the roadmap at the bottom.

## Run the app

```bash
npm install
npm run dev
```

Open **http://localhost:3000/data-quality** (the root `/` redirects there).

## Run the tests

```bash
npm test           # vitest, one-shot
npm run test:watch # watch mode
npm run typecheck  # tsc --noEmit
npm run build      # full Next.js production build (also type-checks + lints)
```

## How an FDE uses the workbench

1. **Paste** the raw client data into the textarea. Strict JSON works, and so does relaxed
   JS-style input (unquoted keys, single quotes, trailing commas) — handy for a quick copy-paste.
   "Load sample" fills it with the exercise dataset.
2. **Propose mapping.** The AI-assisted layer returns, for each canonical field, one or more
   **source columns** (raw column names vary across rows, so e.g. `sku` is fed by both `item`
   and `sku_code`), the **extraction rule** to apply, a **confidence** level and an
   **explanation**.
3. **Review & adjust.** Click a field to reorder its sources by priority and edit each
   source's **transform pipeline** (e.g. `upper · stripChars("-_ ")`) — every step is explicit
   and configurable, no opaque rules.
4. **Apply.** Runs the config over every row deterministically (pure code/regex, no AI — it
   scales to millions of rows). You get the transformed canonical records plus a **diagnostics
   log** graded by severity: conflicts between sources, parse failures (e.g. `"four"`), missing
   SKUs, negative stock, and normalizations applied.

## Architecture

The app is one Next.js (App Router) application split into a framework-agnostic hexagonal core
and a thin SSR frontend. Full details:

- [architecture/summary.md](architecture/summary.md) — overview & the pipeline.
- [architecture/backend.md](architecture/backend.md) — hexagonal layout, ports & adapters,
  the AI-assisted layer, import rules, tests.
- [architecture/frontend.md](architecture/frontend.md) — Next.js App Router, SSR, Server Actions.
- [architecture/quality.md](architecture/quality.md) — quality standards & determinism vs review.
- [architecture/adr/](architecture/adr/) — dated decision log.

### Where to add a new client data format

Per-client column knowledge lives behind the [`MappingInferer`](src/core/aggregates/data_quality/public/port/MappingInferer.ts)
port. Today the mapping is the offline AI answer in
[`OfflineMappingInferer`](src/core/infrastructure/inference/OfflineMappingInferer.ts); the
planned home for explicit client mappings is `src/core/infrastructure/clients/`. Adding a format
means adding a mapping definition / adapter there — **no change to the canonical domain**.

### What is standardized vs client-specific

- **Standardized (the platform):** the canonical `StockPosition` model, validation, the issue
  taxonomy & extraction rules, the review lifecycle, and the inference port + pipeline.
- **Client-specific:** the column → canonical-field mapping for a given client format, isolated
  in the inference/clients layer.

## What I'd improve in production

- A real LLM behind the `MappingInferer` port, returning **schema-validated** structured output.
- Robust input parsing (CSV/Excel paste) instead of the pragmatic relaxed-JSON regex.
- Persist review state (today it is in-memory) and keep an audit trail of accept/reject.
- Enforce the hexagonal import rules with tooling (currently documented as intent only).
- Build out the downstream pipeline: validation, issue detection, suggested fixes, quarantine
  reasons, and the clean canonical dataset export.

## Roadmap (next phases)

1. Business issue detection beyond mapping diagnostics (zero demand suspicious, near-duplicate
   SKU/location pairs).
2. Persisted accept / reject / quarantine review workflow (the `review` domain).
3. Clean canonical dataset export (the subset of rows free of error-level diagnostics).
