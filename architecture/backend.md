# Backend architecture

The backend is a **framework-agnostic, hexagonal TypeScript core** living in `src/core/`. It
holds the deterministic data pipeline (mapping, validation, issue detection, cleaning) and the
AI-assisted inference layer behind a port. It must run, and be tested, without Next.js.

## Stack

- **Language**: TypeScript (strict mode)
- **Runtime**: Node (via Next.js for the app, via Vitest for tests). The core itself imports
  no framework — only the standard library and small pure utilities.
- **Persistence**: none. State is **in-memory** (a store adapter). No real DB, no ORM.
- **AI**: no external LLM API. The "AI-assisted" inference is a **port** with a deterministic
  **heuristic adapter** (a mocked model). The architecture makes the seam obvious so a real
  model could be dropped in later.
- **Tests**: `vitest`. The test tree mirrors `src/core/` under `tests/unit/`.

## Dependencies

Runtime backend dependencies are kept minimal (ideally zero beyond what Next.js already
brings). **Do not add new dependencies without explicit approval.**

## Files architecture to respect

Note: this is the layout for *this* exercise. There are three domains (`stock`, `quality`,
`review`) and one aggregate (`data_quality`). More could be added following the same pattern.

```
src/core/
│
├── domains/
│   ├── stock/                          # canonical Oplit model — STANDARDIZED
│   │   ├── private/
│   │   └── public/
│   │       ├── entities/               # StockPosition, CanonicalCandidate
│   │       ├── port/                   # (none needed yet)
│   │       └── engines/                # StockValidationEngine
│   ├── quality/                        # issue detection + suggested fixes — STANDARDIZED
│   │   ├── private/
│   │   └── public/
│   │       ├── entities/               # Issue, IssueType, Severity, SuggestedFix, Confidence
│   │       ├── port/
│   │       └── engines/                # IssueDetectionEngine, FixSuggestionEngine
│   └── review/                         # human-review lifecycle — STANDARDIZED
│       ├── private/
│       └── public/
│           ├── entities/               # ReviewRow, ReviewStatus
│           ├── port/                   # ReviewRepository (port)
│           └── engines/                # ReviewEngine (accept / reject / quarantine)
│
├── aggregates/
│   └── data_quality/                   # orchestrates the full pipeline (cross-domain)
│       ├── private/
│       └── public/
│           ├── entities/               # PipelineResult, InferredMapping
│           ├── port/                   # MappingInferer (the AI-assisted port)
│           └── engines/                # DataQualityEngine (raw → ReviewRow[])
│
├── engine_builders/                    # composition root / DI — NO business logic
│   ├── domains/
│   │   ├── stock_engine_builder.ts
│   │   ├── quality_engine_builder.ts
│   │   └── review_engine_builder.ts
│   └── aggregates/
│       └── data_quality_engine_builder.ts
│
└── infrastructure/                     # adapters — the only place allowed to touch "outside"
    ├── inference/                      # heuristic adapter for MappingInferer (the mock AI)
    │   └── HeuristicMappingInferer.ts
    ├── clients/                        # CLIENT-SPECIFIC mapping configs (add a format here)
    │   ├── ClientMappingRegistry.ts
    │   └── definitions/                # one file per known client format
    └── store/                          # in-memory adapter for ReviewRepository
        └── InMemoryReviewRepository.ts
```

## Layer responsibilities

### Domains (`domains/<name>/`)
Each domain owns one coherent piece of the **standardized** Oplit platform. It is split into
`public/` (importable by the rest of the app) and `private/` (internal helpers; a `.gitkeep`
placeholder until a real internal need appears).

- `public/entities/` — domain types and value objects. Pure data + pure functions. No I/O.
- `public/port/` — interfaces the domain depends on for *external* collaborators (a
  repository, an LLM client). The domain depends on the **interface**, never the adapter.
- `public/engines/` — service classes that hold the business logic. Engines depend on ports
  (constructor injection); they never touch the outside world directly.

The three domains:
- **stock** — the canonical model `StockPosition` and its validation rules (ranges, required
  fields, what makes a record "valid"). This is the standardized target model.
- **quality** — the **issue taxonomy** (e.g. `MISSING_SKU`, `NEGATIVE_STOCK`, `ZERO_DEMAND`,
  `INVALID_NUMERIC_FORMAT`, `AMBIGUOUS_TARGET_COVERAGE`, `DUPLICATE_SKU_LOCATION`,
  `AUTO_NORMALIZED`) with severities, plus the engine that proposes a **SuggestedFix** for
  each issue *when it is safe*, carrying a confidence level and a human-readable explanation.
- **review** — the review lifecycle. A `ReviewRow` has status `pending | accepted | rejected
  | quarantined`. `ReviewEngine` enforces the legal transitions and exposes the repository
  port so review state can be persisted (in-memory here).

### Aggregates (`aggregates/<name>/`)
An aggregate orchestrates logic that spans **two or more domains**. It is the glue layer above
domains and follows the same internal structure (`private/` + `public/{port,entities,engines}`).

- **data_quality** — drives the whole pipeline. For each raw row it: asks the
  `MappingInferer` (+ the client mapping) how columns map to canonical fields, builds a
  `StockPosition` candidate, runs `stock` validation, runs `quality` issue detection + fix
  suggestion, near-duplicate detection across rows, and produces a `ReviewRow` persisted via
  the `review` domain. It owns the `MappingInferer` port because inference is an orchestration
  concern, not a single domain's responsibility.

Aggregate rules:
- may import from `domains/`;
- may **not** import from `infrastructure/`;
- may **not** import from a sibling aggregate (shared logic belongs in a domain);
- may define ports in `public/port/` for external collaborators (e.g. `MappingInferer`).

### Engine builders (`engine_builders/`)
The **composition root**. Each builder picks the concrete adapters and injects them into the
engines. **Builders contain only DI assembly — no business logic.** The Next.js layer (and the
tests) obtain ready-to-use engines from here, never by `new`-ing adapters themselves.

### Infrastructure (`infrastructure/`)
The **adapters**. This is the only layer allowed to depend on the "outside world" (in this
exercise: in-memory storage and the heuristic inference). It implements the ports defined by
domains and aggregates.

- `inference/HeuristicMappingInferer.ts` — implements `MappingInferer`. Given raw column
  headers (and optionally a known client format), it proposes a canonical mapping with a
  confidence score and an explanation, using alias dictionaries + simple fuzzy matching. This
  is the **mock AI**: swap this adapter for a real LLM client without touching any domain.
- `clients/` — **client-specific** column mappings. `ClientMappingRegistry` exposes the known
  formats; each file under `definitions/` describes one client's column aliases → canonical
  fields. **This is where an FDE adds a new client data format.**
- `store/InMemoryReviewRepository.ts` — implements `ReviewRepository` with an in-memory map.
  The single gateway to "persistence" for review state.

## Ports & adapters (the hexagonal boundary)

- Domains/aggregates define **ports** (TypeScript `interface`s) in `public/port/`.
- **Adapters live under `infrastructure/`**, never inside a domain. Each adapter `implements`
  its port explicitly, so the contract is visible from both sides ("find implementations of
  `MappingInferer`" / `class HeuristicMappingInferer implements MappingInferer`).
- The two ports in this exercise:
  - `ReviewRepository` (review domain) → `InMemoryReviewRepository` adapter.
  - `MappingInferer` (data_quality aggregate) → `HeuristicMappingInferer` adapter.
- Test fakes (e.g. an in-test stub repository) only need to match the interface shape; they do
  not have to live in `infrastructure/`.

## Repositories

Persistence state goes through a **repository port**. Here, the `review` domain declares
`ReviewRepository` in `domains/review/public/port/`, and the in-memory implementation lives in
`infrastructure/store/`. Engines receive the repository by constructor injection and never
reach into the store directly. This keeps the one place that holds mutable state explicit and
swappable (in-memory today, a real DB later) without touching domain code.

## Import rules (intention)

> On this first pass there is **no automated enforcement** (no ESLint boundaries plugin, no
> custom linter). These rules are stated as **intent** and respected manually for now. An
> enforcement step can be added later (e.g. `eslint-plugin-boundaries` or a small AST script
> mirroring the custom linter from the architecture Geoffroy is used to work with).

- `core/domains/**` may not import from `core/infrastructure/**`, `src/app/**`, `next`, or
  `react`. Dependency direction is one-way: infrastructure depends on domain ports, never the
  reverse.
- `core/aggregates/**` may not import from `core/infrastructure/**`, `src/app/**`, or a
  sibling aggregate.
- A domain may not import from a sibling domain (`domains/<X>` ⇏ `domains/<Y>`, X ≠ Y).
  Cross-domain orchestration belongs in an aggregate.
- External SDKs and adapter code live only in `core/infrastructure/**`. Only
  `infrastructure/` and `engine_builders/` may import infrastructure adapters.
- `public/private`: code outside a module imports only from that module's `public/`.
- `src/app/**` reaches the core **only through `engine_builders/`** (the composition root),
  never into domain/aggregate internals or infrastructure directly.

## Tests

`vitest`. The test tree **mirrors** `src/core/` under `tests/unit/`. E.g. the test for
`src/core/domains/quality/public/engines/IssueDetectionEngine.ts` lives at
`tests/unit/core/domains/quality/public/engines/IssueDetectionEngine.test.ts`.

Priority coverage (the most important logic): field mapping/inference, numeric parsing (units,
thousand separators, words like "four"), issue detection, duplicate/near-duplicate detection,
the accept/reject/quarantine lifecycle, and the clean-dataset output. Exhaustive coverage is
not expected.
