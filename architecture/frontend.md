# Frontend architecture

The frontend is a **Next.js App Router** application in `src/app/`. It renders the SSR review
page and drives the human-in-the-loop accept/reject workflow. It is intentionally thin: all
business logic lives in the core (see [backend.md](backend.md)). The frontend's job is to
render server state and dispatch user intent back into the core.

## Stack

- **Framework**: Next.js (App Router) — React Server Components for SSR, Server Actions for
  mutations.
- **Language**: TypeScript (strict mode).
- **State**: server-driven. The review state is in-memory in the core; the page reads it on
  the server and re-renders after each action via `revalidatePath`. No client data-fetching
  library, no `openapi-client` (there is no separate API to type against).
- **Styling**: minimal/plain. Visual design is explicitly not evaluated.
- **Tests**: `vitest` + `@testing-library/react`. Test tree mirrors `src/app/` under
  `tests/unit/`.

> **Why this differs from the frontend Geoffroy is used to work with.** That app is a Vite SPA with
> `openapi-client → services → queries(react-query) → components/domains → pages` because the
> backend is a separate Django service reached over HTTP. Here the backend is the in-process
> core and rendering is server-side, so the `services`/`queries`/`openapi-client` layers
> collapse: Server Components call the core directly, and Server Actions replace mutation
> hooks. The *spirit* (clear layers, one-way imports, a composition seam) is preserved.

## Dependencies

Frontend dependencies live in the root `package.json`. **Do not add new dependencies without
explicit approval.**

## Files architecture to respect

```
src/app/
│
├── layout.tsx                          # root layout
├── page.tsx                            # redirect / link to /data-quality
│
├── data-quality/                       # the one SSR page required by the brief
│   ├── page.tsx                        # RSC: reads pipeline result + clean dataset (SSR)
│   └── actions.ts                      # Server Actions: acceptFix / rejectFix
│
└── _components/
    ├── generic/                        # presentational, reusable, props-only
    │   ├── Table.tsx
    │   └── Badge.tsx                   # status / severity / confidence chips
    └── data-quality/                   # feature components for the review screen
        ├── ReviewTable.tsx             # raw row · proposed StockPosition · issues · fixes
        │                               #   · confidence/severity · status · accept/reject
        └── CleanDatasetTable.tsx       # resulting clean canonical dataset
```

## Layer responsibilities

- **`data-quality/page.tsx`** — a React Server Component. On the server it obtains the
  `DataQualityEngine` from `engine_builders`, runs (or reads) the pipeline, and renders the
  review table + the clean canonical dataset. This is the SSR entry point.
- **`data-quality/actions.ts`** — Server Actions (`"use server"`). `acceptFix` / `rejectFix`
  call the `ReviewEngine` (via `engine_builders`) to transition a `ReviewRow`, then
  `revalidatePath("/data-quality")` so the server re-renders with fresh state.
- **`_components/generic/`** — dumb, reusable UI. Props in, markup out. No knowledge of the
  core, no actions, no data access.
- **`_components/data-quality/`** — feature components for this screen. They receive already
  computed data as props and wire buttons to the Server Actions. They do not call the core
  directly (the page does that and passes data down).

## Import rules (intention)

> Same as the backend: stated as **intent**, respected manually on this first pass, no
> automated enforcement yet.

- `src/app/**` reaches the core **only through `src/core/engine_builders/`** (the composition
  root). It never imports a domain/aggregate engine, entity internals, or an infrastructure
  adapter directly.
- Server Actions (mutations) live in `actions.ts` files, not in components. Components invoke
  actions; they don't define server logic inline.
- `_components/generic/**` is presentational only — it imports neither the core nor actions.
- The core (`src/core/**`) never imports from `src/app/**`, `next`, or `react`. The dependency
  arrow points one way: app → core.

## Tests

`vitest` + `@testing-library/react`, mirroring `src/app/` under `tests/unit/`.

- **Generic components** — props-driven rendering and callbacks (no core, no actions).
- **Feature components** — render given mocked props (e.g. a `ReviewRow[]`), assert the table
  shows raw row, proposed canonical, issues, fixes, confidence/severity and status, and that
  accept/reject buttons call the passed handlers.
- **Page** — mostly covered indirectly; the bulk of the value is the core tests (see
  [backend.md](backend.md)). The accept/reject *lifecycle* is tested at the engine level, not
  through the UI.
