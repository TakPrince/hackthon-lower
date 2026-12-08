# BriefReady — Round 2 submission

**Team:** Zuvaprin · **Event:** CodeElite Pune · **Deadline:** Thu 10 Dec 2026, 10:00 AM IST

## Links

| | |
| --- | --- |
| Working app | https://hackthon-lower.vercel.app/ |
| Source code | https://github.com/TakPrince/hackthon-lower |
| Round 1 deck | `ppt.pdf` (repository root, not published) |

Both links open with no sign-in (checked 8 December 2026), and the repository is
public.

## What it does

Paste a client's exact project request. BriefReady separates what is
**confirmed**, **unclear**, and **missing**, quotes the original wording for
every claim, lists the decisions still owed, and assembles a structured brief.
The brief is editable, the evidence is not, and the reviewed result copies or
downloads as Markdown.

## Features delivered

- **Evidence-backed analysis** — every requirement keeps the exact quote and
  character offsets from the request. Editing cannot change the quote.
- **Three-way classification** — Confirmed, Unclear, Missing, with impact areas
  (scope, timeline, cost, implementation, security).
- **Ambiguity detection** — subjective terms such as _modern_, _simple_,
  _clean_, _better_, _scalable_ become Unclear requirements with a targeted
  clarification question.
- **Structured brief** — overview, objectives, confirmed deliverables and
  requirements, technical constraints, timeline and responsibilities, scope,
  unresolved items.
- **Editable brief** — title, every brief field, requirement wording and
  classification, and question text. Evidence quotes stay read-only.
- **Editing confirms** — a field that no longer reads "To be confirmed" flips to
  Confirmed, and the readiness score moves with it.
- **Deliverables checklist** — seeded from confirmed deliverables; check, add,
  and remove items.
- **Readiness score** — one number combining confirmed fields, confirmed
  requirements, and answered questions.
- **Edit-aware copy and export** — **Copy brief** and **Download .md** emit the
  reviewed draft, including the checklist and answered questions.
- **Reset to generated** — the analyzer output is never mutated, so the original
  brief is always recoverable.
- **Recent projects** — result and draft saved in `localStorage` (v2, migrating
  v1 history), deduplicated by request text, reopenable from the dashboard.
- **Responsive and accessible** — mobile navigation, labelled inputs, live
  regions, visible focus, reduced-motion support, plain-text rendering.

## Tech and implementation

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 App Router (Turbopack), React 19, TypeScript |
| Styling | Tailwind CSS 4, small local UI primitives |
| Analysis | Deterministic rule engine in `src/lib/analysis.ts` |
| API | `POST /api/analyze` with input validation, 20,000-character cap, typed error envelope |
| Persistence | Browser `localStorage`, key `briefready_projects_v2`, v1 migration on read |
| Tests | Node test runner via `tsx` — 37 tests |
| Deploy | Vercel |

Key implementation decisions:

1. **`runAnalysis` is the only swap point.** It returns a single
   `AnalysisResult`; the API route and UI depend on that type, not on the engine.
   An LLM can replace the body later without touching the rest of the app.
2. **Immutable result, mutable draft.** The generated result is never edited.
   A `BriefDraft` layers user changes on top, so "Reset to generated" is just
   re-deriving the draft. Storage keeps both.
3. **Field status is derived, not stored.** A brief field is confirmed when it
   no longer reads "To be confirmed". That makes editing and confirmation the
   same act, with no state to fall out of sync.
4. **Trust boundaries are validated.** Request length and body shape are checked
   in the API route; stored records are shape-checked on read, and corrupt or
   unreadable storage falls back to the generated draft instead of crashing.

Full reasoning is in `docs/adr/001-deterministic-analyzer.md`,
`002-browser-only-persistence.md`, and `003-editable-draft.md`.

## Changes from the Round 1 plan

1. **Hosted LLM → deterministic rule engine.** Round 1 planned an LLM with
   structured JSON output. The shipped engine is rule-based: no API key, no
   request text leaving the machine, identical output for identical input, and
   quote traceability that cannot drift. The cost is lower recall on unusual
   phrasing, measured in `docs/round2-corpus.md`. The LLM remains the first
   Round 3 proposal, behind the existing validator.
2. **Zod schema → hand-written validation.** The plan named Zod. The API has one
   small request shape and the storage layer one record shape, so explicit
   checks cover them without another dependency.
3. **"Nothing stored" → browser-only history.** Round 1 explicitly ruled out
   saved history. Without it, a reload destroyed the user's edits and the
   editable brief had no meaning. History is now `localStorage` only: no
   account, no backend, no server record. Server persistence stays out of scope.
4. **Two-pane view → single review column.** The planned side-by-side original
   request and brief did not survive mobile. The request is quoted in full above
   the brief and every item carries its own evidence, which keeps traceability
   without a split layout.

## Evidence

| Claim | Where |
| --- | --- |
| Round 2 requirements met | `docs/round2-acceptance.md` |
| 10-request corpus, 95% deliverable recall, 100% quote traceability | `docs/round2-corpus.md`, `tests/corpus.test.ts` |
| Automated checks | `npx tsc --noEmit`, `npm run lint`, `npm test` (37), `npm run build` |
| Browser checks | paste → analyze → edit → confirm → copy → download → reload → dashboard → mobile, zero console errors |
| Screenshots | `docs/screenshots/` |

## Round 3 improvements

1. **Model-assisted extraction with the rule engine as fallback.** Replace the
   body of `runAnalysis` with an LLM call that must return the existing
   `AnalysisResult`, and keep the span validator: any quote not found in the
   request is downgraded, and any failed call falls back to today's engine.
   This targets the measured gaps — contradictions and out-of-vocabulary scope.
2. **Client clarification loop.** Send the open questions as a link the client
   can answer; answers arrive attached to the requirement they resolve and flip
   Unclear to Confirmed. Today the freelancer answers them manually.
3. **Versioned briefs with review and approval.** Keep a history of brief
   versions, show what changed between them, and let the client approve a
   specific version. Today a project has one draft.

## Round 1 research promise

Round 1 promised "10 sample requests and 5 freelancer or small-team interviews,
reported in Round 2".

- **10 sample requests: delivered.** The corpus is executable and asserted on
  every test run (`docs/round2-corpus.md`). It found a real recall gap, which
  was fixed before submission.
- **5 interviews: not run.** The build window did not allow recruiting and
  scheduling five freelancers. No interview results are claimed; this is
  disclosed as a scope change.

## Disclosures

- **No AI model in the shipped product.** The analysis engine is deterministic
  and rule-based; no request text is sent to a third-party AI service. This is
  change #1 from the Round 1 plan and is explained in
  `docs/adr/001-deterministic-analyzer.md`.
- **Scaffold.** The Next.js app was started from the standard
  `create-next-app` template and uses the framework's documented libraries. The
  analyzer, editing model, storage layer, interface, and tests were written
  during the event; no pre-existing product code was reused.
- **AI coding assistants** (OpenCode) were used for implementation, refactoring,
  and review. Their output was verified with the project's tests, type check,
  lint, and browser checks.
- **Event window.** All product work was done inside the Round 2 window
  (7–10 December 2026).

## Before submitting

- [x] Deploy to Vercel and use the live app URL.
- [x] Make the GitHub repository public.
- [x] Open both links with no session.
- [ ] Paste → analyze → edit → copy on the deployed URL.
- [ ] Update the PDF deck (not covered here).
- [ ] Commit and push this document.
- [ ] Each participant files their own entry, with their role and the part they
      built. The event rules do not accept one submission per team.
