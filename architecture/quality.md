# Quality standards

## Code design

New code respects high-quality standards:

- **YAGNI** — build the vertical slice the brief asks for, not a speculative platform. The
  hexagonal layout exists to make boundaries clear, not to over-abstract. See the ADR for what
  was intentionally *not* abstracted.
- **SOLID** — engines depend on ports (interfaces), not concrete adapters; each engine has one
  responsibility; new client formats / issue types extend the system without modifying core
  logic.
- **SSOT** — the canonical model `StockPosition` and the issue taxonomy are each defined once,
  in their domain's `entities/`, and reused everywhere. No parallel copies of the same type.
- **KISS** — deterministic heuristics over cleverness. The "AI" layer is a simple, explainable
  adapter behind a port.

## Determinism vs human review (core product principle)

The architecture is explicit about what is automated and what requires a human:

- **Deterministic + auto-fixable (safe)** — unit stripping (`"120 units"` → `120`), thousand
  separators (`"1,200"` → `1200`), embedded rates (`"300 units/week"` → `300`), SKU
  normalization (`"A-123"` → `"A123"`), location normalization (`"DC_01"`/`"dc02"` →
  `"DC-01"`/`"DC-02"`). Each carries a confidence level and an explanation, and is still
  surfaced for the FDE to accept/reject — never applied silently.
- **Never auto-fixed (human-reviewed or quarantined)** — missing SKU, negative stock,
  ambiguous target coverage (`"four"`), and anything the heuristics can't resolve safely.
  These rows are flagged or quarantined rather than guessed.

This separation is the point of the exercise; tests and the ADR both pin it down.

## Linting & styling

Formatter/linter are configured in the repo (Prettier + ESLint, TypeScript strict). Use them.
Avoid `eslint-disable`/`@ts-ignore` unless explicitly justified. Assume the project had zero
warnings before a coding session and keep it that way.

## Testing strategy

- `vitest` for both core and frontend; the test tree mirrors `src/`.
- TDD is encouraged for the core pipeline (red → green → refactor), since the deterministic
  parsing/mapping/detection logic is exactly the kind of thing that benefits from
  test-first.
- Always keep the whole suite green, even for tests that seem unrelated to the current change.
- Coverage priorities (not exhaustive): field mapping/inference, numeric parsing, issue
  detection, duplicate detection, accept/reject/quarantine lifecycle, clean-dataset output.

## What "done" looks like for an increment

A change is done when: the relevant core/UI tests are green, the full suite is green, lint and
type-check pass with zero warnings, and the determinism-vs-human-review boundary is preserved
(no new silent auto-correction of unsafe values).
