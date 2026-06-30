# 6. Tolerant input parsing (relaxed JSON)

- Date: 2026-06-30
- Status: Accepted

## Problem

A strict `JSON.parse` rejected the data Geoffroy pasted, because it was JS-style object literals
with **unquoted keys** (`{ item: "A-123" }`). Since the inference layer only needs column
*names*, demanding perfect JSON is needless friction for an FDE doing a quick copy-paste.

## Options considered

- **Require strict JSON** — reject anything non-conformant (what we had).
- **Add a JSON5 dependency** — robust, but a new dep, and offline-only constraint.
- **Relax with a regex pre-pass** — quote keys, accept single quotes, strip trailing commas,
  then `JSON.parse`.
- **`eval` the input** — accepts real JS literals, but executes arbitrary pasted code (runs in
  the Server Action, i.e. server-side) — unacceptable.
- **Let a real LLM ingest the raw text** — the eventual production answer, not available offline.

## Decision

`parseRawInput` (app layer) tries strict JSON first, then a regex "relax" pass before parsing
again. Lives in `src/app/data-quality/parseRawInput.ts`, covered by tests.

## Why

Prompted by Geoffroy's observation — "comme on fait de l'IA on n'a pas vraiment besoin du json,
on aurait pu fonctionner avec un json cassé." The relax pass needs no dependency (offline),
avoids `eval`'s security risk, and is good enough for typical pastes.

## Consequences

The relaxer is a **pragmatic regex**, not a real JS parser — it can mis-handle exotic values
(e.g. a `, key:` substring inside a string). Acceptable for this tool. Production answer:
a real lenient parser (JSON5) or letting the LLM ingest raw text/CSV directly.
