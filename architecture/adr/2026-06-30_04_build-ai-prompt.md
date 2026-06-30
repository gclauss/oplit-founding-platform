# 4. Build the AI system prompt even though it is not sent

- Date: 2026-06-30
- Status: Accepted

## Problem

The brief says building the AI prompt is "accepted though optional". The mock
([03](2026-06-30_03_ai-inference-offline-mock.md)) returns a canned answer, so a prompt is not
functionally required. Do we build one anyway?

## Options considered

- **Skip it** — the offline mock needs no prompt.
- **Build the real prompt and have the mock ignore its output** — `buildMappingPrompt`
  assembles the canonical spec + sample rows on each call.

## Decision

Build the real system prompt; the offline adapter constructs it (`void buildMappingPrompt(...)`)
but does not consume it. It is exported for display and future reuse.

## Why

My call (not a directive). It makes the AI seam explicit *in code* at near-zero cost: the
prompt is the exact artifact we'd hand a real LLM the day the adapter is swapped, and it lines
the implementation up with the intended mental model — "raw data + system prompt → structured
mapping".

## Consequences

A tiny, intentional dead-ish path: the prompt is built but unused by the mock. Worth keeping
because it documents intent and de-risks the real-LLM swap.

> Borderline: this is small enough that it could have been a footnote on ADR 3 rather than its
> own decision. Kept separate to honor "one decision per file".
