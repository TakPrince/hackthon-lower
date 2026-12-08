# ADR 002 — Browser-only persistence

**Status:** Accepted · 8 December 2026
**Context:** Round 1 stated "Data: one pasted request, nothing stored" and listed
saved history as out of scope.

## Decision

Projects are stored in `localStorage` under `briefready_projects_v2`, capped at
20 entries, deduplicated by normalised request text. There is no backend, no
account, and no server-side record of any request.

## Why

The reviewer flow is "review, edit, copy, come back later". Without persistence,
a reload destroyed the work and the edit features would have had no meaning.
The scope was extended because the product did not work as a tool without it.

## Consequences

- History is per browser and per device; it does not follow the user.
- `briefready_projects_v1` records are migrated on read and rewritten as v2, so
  existing history keeps opening.
- This is disclosed as change #3 from the Round 1 plan. Server persistence and
  accounts remain a Round 3 proposal.
