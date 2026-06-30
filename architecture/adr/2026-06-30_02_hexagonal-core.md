# 2. Hexagonal core in TypeScript, mirroring the architecture Geoffroy is used to work with

- Date: 2026-06-30
- Status: Accepted

## Problem

The brief stresses a clear separation between raw data, client mapping, the canonical domain
model and the review workflow. How should the backend be structured to make those
responsibilities obvious — and to suit a *platform* engineer role?

## Options considered

- **Pragmatic/flat Next app** — business logic in route handlers + a `lib/` folder. Fastest
  for a 2h app, but blurs the boundaries the brief asks to highlight.
- **Hexagonal core (ports & adapters)** — `domains` / `aggregates` / `engine_builders` /
  `infrastructure`, with a `public/private` split, mirroring the conventions of the
  architecture Geoffroy is used to work with, but in full TypeScript.

## Decision

Hexagonal core under `src/core/`, framework-agnostic (no `next`/`react` import). Layout in
[architecture/backend.md](../backend.md).

## Why

**Primarily a directive from Geoffroy** — "on va suivre une architecture hexagonale", with
the architecture Geoffroy is used to work with given as the reference. Independent rationale
I'm comfortable defending:
the role is platform engineering, and ports/adapters make the two boundaries the brief cares
about explicit and swappable — *where AI intervenes* (the `MappingInferer` port) and
*standardized vs client-specific*. The cost is more ceremony than a 2h app strictly needs.

> Honest note: the flat alternative was **not** seriously prototyped or compared — this was a
> design constraint set up front, not the outcome of a trade study.

## Consequences

More folders/indirection. The domain stays free of framework/SDK deps; adapters are
one-file swaps. Mirrors a structure the team already knows.
