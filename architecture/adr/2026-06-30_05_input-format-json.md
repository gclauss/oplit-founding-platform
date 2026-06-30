# 5. Input format — JSON (paste)

- Date: 2026-06-30
- Status: Accepted

## Problem

The FDE pastes raw client data into a textarea. What input format does the first slice accept?

## Options considered

- **JSON array of objects** — matches the brief's `rawClientData` shape.
- **CSV** — closer to a real spreadsheet export, but needs a CSV parser (delimiters, quotes).
- **Auto-detect both** — most flexible, more code/tests up front.

## Decision

JSON array of row objects. (Chosen by Geoffroy when asked.)

## Why

It matches the brief's dataset 1:1, so the "Load sample" button can paste it verbatim and
parsing is trivial. CSV is a realistic future format but was deferred to keep the first slice
small.

## Consequences

Real client exports are often CSV/Excel — noted as a future extension. Input parsing is a
UI/adapter concern, so adding CSV later means a new parser in the app layer, not a core change.
See [06](2026-06-30_06_tolerant-input-parsing.md) for how strict the JSON parsing is.
