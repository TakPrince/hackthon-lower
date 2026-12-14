# BriefReady

BriefReady turns incomplete project requests into structured, evidence-based
project briefs. Paste a client's exact wording and it separates what is
**confirmed**, **unclear**, and **missing**, then produces a brief, a readiness
checklist, and prioritized clarifying questions.

**Live demo:** https://hackthon-lower.vercel.app/ · **Source:** https://github.com/TakPrince/hackthon-lower

Built with Next.js 16 (App Router, Turbopack, Cache Components), React 19,
Tailwind CSS 4, and TypeScript.

## Features

- **Model-assisted extraction** — with an API key set, the analyzer uses a
  language model and checks every quote against the request; without one, a
  deterministic rule engine runs. A badge shows which path was used.
- **Client question link** — share a short, opaque link (`/client?s=…`) the
  client can open without signing in. One **Send answers** click posts the
  replies; the freelancer's project page picks them up automatically, resolves
  the matching questions and confirms linked requirements. The client can also
  add an optional note in the same box; note and answers arrive together and
  show in the project's "Client responses". The client page has no route back
  to the dashboard.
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

### Environment

All variables are optional.

| Variable | Purpose |
| --- | --- |
| `NVIDIA_API` | Enables model-assisted extraction. Without it the rule engine runs and nothing leaves the browser. |
| `NVIDIA_MODEL` | Overrides the default `minimaxai/minimax-m3.1-flash`. |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Upstash Redis for shared share links and client answers. Without them, both use process memory — fine locally, not across serverless instances. |

### Scripts

```bash
npm run dev        # start the development server
npm run build      # production build
npm run start      # serve the production build
npm run lint       # ESLint
npm run typecheck  # type check
npm test           # analyzer, model, draft, storage, export, corpus, and review tests
npm run check      # typecheck + lint + tests
```

## Code standards

- Detection rules live in `src/lib/analysis.ts`; `src/lib/model.ts` stays a
  validator that never trusts an unquoted model claim.
- API routes return one error shape from `src/lib/api-response.ts`; shared
  limits and patterns live in `src/lib/constants.ts`.
- Reuse existing helpers (`findSpan`, `findAllSpans`, `apiError`, `addResponse`)
  before adding new ones; keep pure logic in `lib`, requests in `app/api`,
  rendering in `components`.
- Run `npm run check` before committing. Fix warnings, do not suppress them.
- Comment only why a line exists. No unrelated reformatting and no new
  dependency for a few lines of code.

## How the analysis works

The rule engine lives in `src/lib/analysis.ts`. With `NVIDIA_API` set,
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
6. **Share questions** — copy a short token link; the client answers in one
   click and the matching questions and requirements update on your project
   page, with no link to open back.
7. **Save a version** — snapshot the draft before sharing, then compare,
   approve, or restore versions from the Brief versions section.

## Documentation

- `docs/round2-acceptance.md` — the acceptance checklist with verification
  evidence.
- `docs/round2-corpus.md` — 10 requests through the analyzer, with recall and
  traceability results.
- `docs/submission.md` — Round 3 write-up, evidence, disclosures and roadmap.
- `docs/adr/` — decisions behind the analyzer, storage, editing and the client loop.
- `docs/screenshots/` — captured from the running app.

## Screenshots

| | |
| --- | --- |
| Paste a request | `docs/screenshots/01-paste-request.png` |
| Generated brief | `docs/screenshots/02-generated-brief.png` |
| Edit mode | `docs/screenshots/03-edit-mode.png` |
| Deliverables | `docs/screenshots/04-deliverables.png` |
| Mobile view | `docs/screenshots/05-mobile.png` |
| Empty dashboard | `docs/screenshots/06-dashboard-empty.png` |
| Client questions | `docs/screenshots/07-client-questions.png` |
| Client thank-you | `docs/screenshots/08-thanks.png` |
| Client responses on the project | `docs/screenshots/09-client-responses.png` |
| Versions and responses | `docs/screenshots/10-versions.png` |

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

`POST /api/answers`

```json
{ "projectId": "project_…", "answers": [{ "question": "Which pages?", "answer": "Home and Contact" }], "note": "Optional extra context" }
```

Returns `{ "ok": true, "responses": [...] }`. `GET /api/answers?projectId=…`
returns the stored responses. At most 20 answers per request; `note` is
optional and may be sent on its own with an empty `answers` array.

`POST /api/share`

```json
{ "p": "project_…", "t": "Website", "r": "Build a site", "q": [{ "i": "1", "x": "Which pages?" }] }
```

Returns `{ "ok": true, "token": "…" }`; the client link is `/client?s=<token>`.
`GET /api/share?token=…` returns the stored question list. Shares expire after
30 days. All three routes report failures as
`{ "ok": false, "error": { "code", "message", "retryable" } }`.

## Project structure

```
src/
  app/
    page.tsx              Dashboard
    analyze/page.tsx      Analysis workspace
    client/page.tsx       Client question page
    api/analyze/route.ts  Analysis API
    api/answers/route.ts  Client answer inbox API
    api/share/route.ts    Short-link share API
    error.tsx             Error boundary
    not-found.tsx         404 page
  components/
    analysis/             Workspace, results, editor, questions, responses, versions
    dashboard/            Recent projects
    layout/               App shell and header
    ui/                   Button, badge, textarea primitives
  lib/
    analysis.ts           Deterministic analysis engine
    model.ts              NVIDIA NIM adapter with quote validation
    clarification.ts      Share/answer encoding and draft merge
    client-store.ts       Shared store for answers and share tokens
    api-response.ts       Common API error shape
    constants.ts          Shared limits
    draft.ts              Editable draft: confirmation, readiness, checklist
    export.ts             Markdown serialization (generated or draft)
    storage.ts            localStorage project history (v2 with v1 migration)
    versions.ts           Version snapshots, compare and approval
    types.ts              Shared API and domain types
```

## Notes and limitations

- Without an API key the engine is rule-based and intentionally conservative:
  it prefers asking a question over guessing. With `NVIDIA_API` set the model
  runs first, and every quote is checked against the request before it is used.
- Projects live in this browser's `localStorage`; there is no account. Share
  tokens and client answers are the only server-side records, kept in Upstash
  Redis when configured and in process memory otherwise.
- Contradictions and unrecognised scope are flagged by simple rules: an excluded
  feature, two conflicting page counts, and up to three requirement-shaped
  clauses the rules did not match. This is not a language-model judgement.
- Requirements can be edited but not added or reordered yet.
- Analyses are deterministic and can be reproduced exactly for a given input.
