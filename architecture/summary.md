# Copilot Data Quality Workbench — Architecture overview

This project is a small fullstack TypeScript app that helps a Forward Deployed Engineer (FDE)
turn messy client data into a clean canonical dataset. The FDE uploads/inspects raw client
rows; the app infers a mapping to the canonical Oplit model (`StockPosition`), detects data
issues, proposes safe fixes with a confidence level and an explanation, and lets the FDE
accept or reject each fix. Rows that cannot be cleaned safely are quarantined rather than
silently corrected. The output is a clean canonical dataset.

The whole app is **one Next.js (App Router) application**. There is no separate backend
service: the deterministic data pipeline lives in a framework-agnostic core, and the SSR page
calls into it directly through a composition root.

## Where to look

| Topic | File |
|-------|------|
| Backend rules (hexagonal layout, ports & adapters, the AI-assisted layer, import rules, tests) | [architecture/backend.md](backend.md) |
| Frontend rules (Next.js App Router, SSR, Server Actions, layering, import rules, tests) | [architecture/frontend.md](frontend.md) |
| Quality standards (YAGNI/SOLID/SSOT/KISS + TDD + Vitest) | [architecture/quality.md](quality.md) |

## Topology

A single Next.js app, split into two top-level concerns under `src/`:

- `src/core/` — the **backend**: a hexagonal, framework-agnostic TypeScript core (domains,
  aggregates, engine builders, infrastructure adapters). It must not import `next` or `react`.
- `src/app/` — the **frontend**: Next.js App Router. Server Components render the SSR review
  page; Server Actions handle the accept/reject workflow against in-memory state.

No real database, no auth, no Docker, no external LLM API. In-memory state is fine. The app
runs locally with simple commands (documented in the README).

## The pipeline (the heart of the product)

```
raw client data
  → schema / field inference        (AI-assisted layer — heuristic, proposes a mapping)
  → client-specific mapping         (per-client column aliases → canonical fields)
  → canonical model                 (StockPosition candidate)
  → validation                      (deterministic, standardized)
  → issue detection                 (deterministic taxonomy)
  → suggested fixes                 (deterministic, each with confidence + explanation)
  → human review                    (accept / reject / quarantine)
  → clean canonical dataset
```

The two boundaries that the architecture makes explicit:

1. **Where AI is allowed to intervene** — only the *field/schema inference* step (proposing
   which raw column maps to which canonical concept) is "AI-assisted". It is modeled as a
   port with a deterministic heuristic adapter. Everything downstream (validation, issue
   detection, fixes, lifecycle) is deterministic and human-reviewable.
2. **What is standardized vs client-specific** — the canonical model, validation, issue
   taxonomy and review lifecycle are standardized (the Oplit platform). The per-client column
   mappings are client-specific configuration, isolated in `infrastructure/clients/`.

See [backend.md](backend.md) for how these map onto the code layout.
