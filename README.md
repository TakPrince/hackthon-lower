# BriefReady

BriefReady turns incomplete project requests into structured, evidence-based
project briefs. Paste a client's exact wording and it separates what is
**confirmed**, **unclear**, and **missing**, then produces a brief, a readiness
checklist, and prioritized clarifying questions.

Built with Next.js 16 (App Router, Turbopack, Cache Components), React 19,
Tailwind CSS 4, and TypeScript.

## Features

- **Model-assisted extraction** — with an API key set, the analyzer uses a
  language model and checks every quote against the request; without one, a
  deterministic rule engine runs. A badge shows which path was used.
- **Client question link** — share the open questions as a URL the client can
  answer without signing in; their reply link merges the answers into the draft
  and confirms the requirements they resolve.
- **Versioned briefs** — save snapshots, compare a saved version with the
  current draft, mark one client-approved, and restore any version.
- **Evidence-backed requirements** — every confirmed or unclear item keeps the
  quote and character offsets from the original request.
- **Three-way classification** — Confirmed, Unclear, and Missing, with impact
  areas (scope, timeline, cost, implementation, security).
- **Ambiguity detection** — flags subjective terms such as _modern_, _simple_,
  _clean_, _better_, and _scalable_ with a concrete clarification question.
- **Structured brief** — overview, objectives, deliverables, requirements,
  technical constraints, timeline, scope, and unresolved items.
- **Editable brief** — edit the title, every brief field, requirement wording and
  classification, and question text. Evidence quotes stay read-only, so
  traceability survives editing.
- **Editing confirms** — a field that no longer reads "To be confirmed" flips to
  Confirmed, and the readiness score moves with your edits.
- **Deliverables checklist** — seeded from confirmed deliverables; check items
  off, add your own, remove what does not apply.
- **Edit-aware copy and export** — **Copy brief** and **Download .md** emit the
  edited draft, including the checklist and answered questions.
- **Reset to generated** — the analyzer output is never mutated, so you can
  always return to the original brief.
- **Recent projects** — generated result and your draft are saved in
  `localStorage` (v2, migrating v1 history), deduplicated by request text.
- **Readiness score** — one number combining confirmed fields, confirmed
  requirements, and answered questions.
- **Responsive and accessible** — mobile navigation, labelled inputs, live
  regions, keyboard focus styles, and reduced-motion support.

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Scripts

```bash
npm run dev        # start the development server
npm run build      # production build
npm run start      # serve the production build
npm run lint       # ESLint
npm run typecheck  # type check
npm test           # analyzer, model, draft, storage, export, corpus, and review tests
```

## How the analysis works

The rule engine lives in `src/lib/analysis.ts`. With `NVIDIA-API` set,
`src/lib/model.ts` calls a hosted model first; every reported quote must be an
exact slice of the request, and any error or timeout falls back to the rule
engine. No key is required to use the app. The rules then work as follows:

1. **Project type** — recognises websites, e-commerce, portfolios, landing
   pages, dashboards, mobile apps, APIs, games, and more.
2. **Explicit vs vague deadlines** — parses dates and relative deadlines, and
   flags vague words like “quickly” or “ASAP”.
3. **Scope extraction** — detects page counts, named pages, features
   (search, login, payments, uploads, notifications, …), and technologies.
4. **Gap detection** — adds Missing requirements when core scope, payment
   providers, or other blocking details are absent.
5. **Ambiguity rules** — subjective terms become Unclear requirements plus a
   targeted clarification question.
6. **Brief assembly** — confirmed items build the brief, while unresolved items
   are collected under “Unresolved requirements”.

`POST /api/analyze` calls `runModelAnalysis` first and falls back to
`runAnalysis`. Both return the same `AnalysisResult` from `src/lib/types.ts`.
Set `NVIDIA_MODEL` to use a different model from the catalog.

## Demo scenarios

| Request | Result |
| --- | --- |
| “Build a modern website quickly.” | Website confirmed; deadline unclear; pages/features missing; “modern” flagged |
| “Build a 5-page portfolio website using Next.js and Tailwind CSS. Include Home, About, Projects, Blog and Contact pages. Complete it by 20 December 2026.” | Fully confirmed brief with five pages, stack, and deadline |
| “Create an e-commerce website with product search, user login and payment integration. The design should be simple.” | Features confirmed; payment provider missing; “simple” flagged |
| “Make it better.” | Insufficient information with five discovery questions |

## The review flow (what the demo shows)

1. **Paste** the client's exact wording — or click one of the sample requests.
2. **Analyze** — requirements, ambiguities, missing decisions, brief, checklist,
   and questions are generated.
3. **Edit brief** — fill a "To be confirmed" field with the real answer. The field
   flips to Confirmed and the readiness score rises.
4. **Review** — check off deliverables, mark questions answered, adjust a
   requirement's classification.
5. **Copy brief** — the clipboard now holds the reviewed document, not the raw
   output. **Reset to generated** restores the original at any time.
6. **Share questions** — send the client a link; their answers come back as a
   link that resolves the matching questions and requirements.
7. **Save a version** — snapshot the draft before sharing, then compare,
   approve, or restore versions from the Brief versions section.

## Documentation

- `docs/round2-acceptance.md` — the acceptance checklist with verification
  evidence.
- `docs/round2-corpus.md` — 10 requests through the analyzer, with recall and
  traceability results.
- `docs/submission.md` — Round 2 write-up plus the Round 3 improvements delivered.
- `docs/adr/` — decisions behind the analyzer, storage, and the editable draft.
- `docs/screenshots/` — captured from the running app.

## How the editing model works

`runAnalysis` produces an immutable `AnalysisResult`. The user edits a
`BriefDraft` derived from it (`src/lib/draft.ts`), and storage keeps both, so
"Reset to generated" is just `toDraft(result)`.

- Brief field status is derived: a field is `confirmed` once it no longer reads
  "To be confirmed". Editing therefore *is* confirmation.
- Evidence quotes are copied from the request and are never editable.
- `resultToMarkdown(result, draft)` serialises the draft, so copy and download
  always match what is on screen.

## API

`POST /api/analyze`

```json
{ "originalRequest": "Build a modern website quickly." }
```

Response:

```json
{
  "ok": true,
  "result": {
    "status": "success",
    "originalRequest": "...",
    "requirements": [],
    "ambiguities": [],
    "brief": {},
    "checklist": [],
    "questions": []
  }
}
```

Errors use `{ "ok": false, "error": { "code", "message", "retryable" } }`.
Requests are capped at 20,000 characters.

`GET /api/analyze` returns a small health payload.

## Project structure

```
src/
  app/
    page.tsx              Dashboard
    analyze/page.tsx      Analysis workspace
    api/analyze/route.ts  Analysis API
    error.tsx             Error boundary
    not-found.tsx         404 page
  components/
    analysis/             Workspace, results, brief editor, deliverables, questions
    dashboard/            Recent projects
    layout/               App shell and header
    ui/                   Button, badge, textarea primitives
  lib/
    analysis.ts           Deterministic analysis engine
    draft.ts              Editable draft: confirmation, readiness, checklist
    export.ts             Markdown serialization (generated or draft)
    storage.ts            localStorage project history (v2 with v1 migration)
    types.ts              Shared API and domain types
```

## Notes and limitations

- The engine is rule-based, so it is intentionally conservative: it prefers
  asking a question over guessing. This is a deliberate change from the Round 1
  plan (see `docs/adr/001-deterministic-analyzer.md`).
- History is stored per browser only. There is no account or server database.
- Requirements can be edited but not added or reordered yet.
- Analyses are deterministic and can be reproduced exactly for a given input.
