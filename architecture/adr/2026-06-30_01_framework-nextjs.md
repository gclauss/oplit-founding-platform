# 1. Framework — Next.js (App Router)

- Date: 2026-06-30
- Status: Accepted

## Problem

The brief requires an SSR-capable TypeScript fullstack app with an accept/reject review
workflow. The author (Geoffroy) is primarily a React developer, and the whole thing is
timeboxed to ~2h. Which framework?

## Options considered

- **Next.js (App Router)** — React, native SSR, React Server Components + Server Actions.
- **Remix** — also React, loaders/actions; great for forms/mutations.
- **TanStack Start** — React, modern but younger ecosystem.
- **SvelteKit / Nuxt** — would require learning a non-React framework.

## Decision

Next.js with the App Router.

## Why

Closest to React, so the smallest learning surface for Geoffroy. Native SSR matches the
required `/data-quality` page, and Server Components + Server Actions cover the mutation flow
without standing up a separate API. Remix and TanStack Start were genuinely viable but offered
no decisive advantage given the React background; Svelte/Nuxt were ruled out to avoid learning
a new framework under the timebox. Geoffroy proposed Next.js and I confirmed it on this basis.

## Consequences

Single app, Server Actions for mutations. The SSR page renders server state and re-renders
after each action.
