# BriefReady

BriefReady turns incomplete project requests into structured, evidence-based
project briefs. Paste a client's exact wording and it separates what is
**confirmed**, **unclear**, and **missing**, then produces a brief, a readiness
checklist, and prioritized clarifying questions.

Built with Next.js 16 (App Router, Turbopack, Cache Components), React 19,
Tailwind CSS 4, and TypeScript.

## Features

- **Evidence-backed requirements** — every confirmed or unclear item keeps the
  quote and character offsets from the original request.
- **Three-way classification** — Confirmed, Unclear, and Missing, with impact
  areas (scope, timeline, cost, implementation, security).
- **Ambiguity detection** — flags subjective terms such as _modern_, _simple_,
  _clean_, _better_, and _scalable_ with a concrete clarification question.
- **Structured brief** — overview, objectives, deliverables, requirements,
  technical constraints, timeline, scope, and unresolved items.
- **Readiness checklist** — shows how much of the brief is actually ready.
- **Prioritized clarifying questions** — ask the blocking questions first.
- **Recent projects** — analyses are saved in `localStorage`, deduplicated by
  request text, and can be reopened or deleted from the dashboard.
- **Markdown export** — copy the brief or download it as a `.md` file.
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
npm run dev     # start the development server
npm run build   # production build
npm run start   # serve the production build
npm run lint    # ESLint
npm test        # analyzer + export tests (Node test runner via tsx)
npx tsc --noEmit # type check
```

## How the analysis works

The analyzer lives in `src/lib/analysis.ts`. It is a deterministic,
rule-based engine — no external AI key is required:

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

To swap in a language model later, replace the body of `runAnalysis` with a
provider call that returns the same `AnalysisResult` shape from
`src/lib/types.ts`. The API route and UI do not need to change.

## Demo scenarios

| Request | Result |
| --- | --- |
| “Build a modern website quickly.” | Website confirmed; deadline unclear; pages/features missing; “modern” flagged |
| “Build a 5-page portfolio website using Next.js and Tailwind CSS. Include Home, About, Projects, Blog and Contact pages. Complete it by 20 December 2026.” | Fully confirmed brief with five pages, stack, and deadline |
| “Create an e-commerce website with product search, user login and payment integration. The design should be simple.” | Features confirmed; payment provider missing; “simple” flagged |
| “Make it better.” | Insufficient information with five discovery questions |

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
    analysis/             Workspace, results, brief, checklist, questions
    dashboard/            Recent projects
    layout/               App shell and header
    ui/                   Button, badge, textarea primitives
  lib/
    analysis.ts           Deterministic analysis engine
    export.ts             Markdown serialization
    storage.ts            localStorage project history
    types.ts              Shared API and domain types
```

## Notes and limitations

- The engine is rule-based, so it is intentionally conservative: it prefers
  asking a question over guessing.
- History is stored per browser only. There is no account or server database.
- Analyses are deterministic and can be reproduced exactly for a given input.
