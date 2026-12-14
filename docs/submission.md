# BriefReady — Round 3 submission

**Team:** Zuvaprin · **Event:** CodeElite Pune · **Deadline:** Wed 16 Dec 2026, 10:00 AM IST

## Links

| | |
| --- | --- |
| Working app | https://hackthon-lower.vercel.app/ |
| Source code | https://github.com/TakPrince/hackthon-lower |
| Round 1 deck | kept outside the public repo (contains personal numbers) |

Both links open with no sign-in (re-checked 13 December 2026), and the
repository is public.

## What it does

Paste a client's exact project request. BriefReady separates what is
**confirmed**, **unclear**, and **missing**, quotes the original wording for
every claim, lists the decisions still owed, and assembles a structured brief.
The brief is editable, the evidence is not, and the reviewed result copies or
downloads as Markdown.

## Features delivered

- **Model-assisted extraction** — with `NVIDIA_API` set, the analyzer calls a
  hosted model first. Every reported quote must be an exact slice of the
  request; a bad quote is downgraded, and any error or timeout falls back to
  the rule engine. A badge shows which path produced the brief.
- **Client clarification loop** — "Share questions" copies a short opaque link
  with no project text in it. The client answers in one click; the freelancer's
  project page picks the answers up automatically, resolves the questions and
  confirms linked Unclear requirements. An optional note field travels with the
  answers and appears in the freelancer's "Client responses" list.
- **Versioned briefs** — save a snapshot, compare it with the current draft
  field by field, mark it client-approved, or restore it.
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
| Analysis | Model path in `src/lib/model.ts`, rule engine in `src/lib/analysis.ts`, one shared `AnalysisResult` type |
| API | `/api/analyze`, `/api/answers` and `/api/share`; input caps and one typed error envelope |
| Persistence | Projects in browser `localStorage` (`briefready_projects_v2`, v1 migration) with version snapshots; share tokens and client answers in Upstash Redis when configured, process memory otherwise |
| Tests | Node test runner via `tsx` — 68 tests |
| Model config | `NVIDIA_API` key, optional `NVIDIA_MODEL` override; no key needed to use the app |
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
5. **The model cannot invent evidence.** `parseModelResponse` locates every
   reported quote in the original request, drops it and downgrades the claim if
   it is not found, and merges the rule engine's Missing items so the count
   matches the report. Any failed call falls back to the rules.
6. **The client loop sends only what it must.** Round 2 used base64url URL
   payloads. Round 3 replaced that with an opaque token: the question list is
   stored server-side for 30 days and the URL carries only 12 random
   characters. Old `?q=` links still work. Payloads are shape-checked and
   capped before storage.
7. **Versions are snapshots, not logs.** Each project stores capped snapshots
   of the draft, so comparing, approving and restoring cannot change the
   generated result.

Full reasoning is in `docs/adr/001-deterministic-analyzer.md`,
`docs/adr/002-browser-only-persistence.md`, `docs/adr/003-editable-draft.md`,
and `docs/adr/004-server-side-client-loop.md`.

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
   account, no backend, no server record. Round 3 adds an optional server
   record for share tokens and client answers only (see the improvements).
4. **Two-pane view → single review column.** The planned side-by-side original
   request and brief did not survive mobile. The request is quoted in full above
   the brief and every item carries its own evidence, which keeps traceability
   without a split layout.

## Evidence

| Claim | Where |
| --- | --- |
| Round 2 requirements met | `docs/round2-acceptance.md` |
| 10-request corpus, 95% deliverable recall, 100% quote traceability | `docs/round2-corpus.md`, `tests/corpus.test.ts` |
| Automated checks | `npm run typecheck`, `npm run lint`, `npm test` (68), `npm run build` (7 routes) |
| Browser checks | paste → analyze → edit → confirm → copy → download → reload → dashboard → mobile, zero console errors |
| Round 3 browser smoke | 32/32: model badge, short token link, one-click client send with note, automatic merge, note visible on the dev page and after reload, no client header, version save/compare/approve, legacy link |
| Screenshots | `docs/screenshots/` |

## Round 3 improvements delivered

The three improvements named at Round 2 are complete and verified on the
production build (set `NVIDIA_API` in the environment to activate the model
path):

1. **Model-assisted extraction with the rule engine as fallback — done.**
   `runModelAnalysis` calls the NVIDIA NIM chat API with `NVIDIA_API` set and
   returns the same `AnalysisResult` type. `parseModelResponse` anchors every
   quote to the original request, downgrades untraceable claims, merges the
   rule engine's Missing items, and rebuilds the unresolved text so the report
   and the counts agree. Any HTTP error, timeout, or bad JSON falls back to the
   rule engine; the UI badge shows the path used.
2. **Client clarification loop — done.** The review page shares a 12-character
   opaque token (`/client?s=…`), not the questions themselves: the payload is
   stored server-side for 30 days and the URL exposes no title, request, or
   question text. The client answers on `/client` with no account and clicks a
   single **Send answers** button; the answers post to `/api/answers`. The freelancer's project page polls that endpoint, adds
   unseen replies to "Client responses", resolves the matching questions and
   confirms linked requirements — no reply link to open. The client page renders
   without the site header and ends on a Thank-you screen, with no route to the
   freelancer's dashboard. Responses are cached with the project, so a reload
   keeps them even if the store is restarted. Storage is Upstash Redis (Vercel
   Marketplace; either the `KV_*` or `UPSTASH_REDIS_*` variable names) with a
   process-local fallback for development; if the store is unreachable the
   client can copy the link as a fallback.
3. **Versioned briefs with review and approval — done.** Each saved project
   stores capped snapshots of the draft. "Save current version", Compare (a
   field-level before → after list), Approve, and Restore are available in the
   Brief versions section, with an "Client approved" badge on the chosen one.

The three improvements named at Round 3 are all shipped:

1. **Conflict and unknown-scope detection — done.** `applyScopeChecks` in
   `src/lib/analysis.ts` marks an only-excluded feature as Unclear, adds a
   "Conflicting scope" item quoting both sides when a feature (or the page
   count) is stated two incompatible ways, and adds "Unrecognised scope" items
   for requirement-shaped clauses no rule matched (capped at three). Each new
   item carries exact offsets, produces a client question, and is applied on
   both the rule path and the model path, so a model key cannot drop it.
2. **Client clarification link — done.** Item 2 above: one-click, no account,
   no reply link, answers plus optional note attached to the right requirements.
3. **Versioned briefs with diff and approval — done.** Item 3 above: an audit
   trail of saved versions with a clear "Client approved" record.

## Testing details

- **68 automated tests** via `npm test`: analyzer, model validator, draft,
  clarification merge, versions, storage, export, and the 10-request corpus.
- **Corpus:** 10 requests, 95% stated-deliverable recall (20/21), 100% evidence
  traceability — every reported quote is an exact slice of its request.
- **Browser smoke:** 32/32 checks on the production build with headless
  Chromium — analyze with the model badge, short opaque share token, client
  answers sent to the API, automatic merge and resolved question on the dev
  page, survival across a hard reload, no site header on the client page, the
  legacy self-contained link still rendering, version save/compare/approve,
  and dashboard, zero console errors.
- **Types, lint, build:** `npm run typecheck`, `npm run lint` and
  `npm run build` are clean; the build emits seven routes.

## Product roadmap

1. **Shareable reviewed brief** — a read-only client link for the approved
   version, replacing the copy/paste step.
2. **Server-side workspaces** — optional accounts and shared projects when a
   freelancer works with a team; browser-only storage stays the default.
3. **DOCX/PDF brief export** — formatted delivery alongside the existing
   Markdown output.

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

- **Model path (added in Round 3).** When `NVIDIA_API` is set, the request text
  is sent to NVIDIA's hosted NIM API for extraction, as described above. With
  no key, the app stays deterministic and rule-based and sends nothing to a
  third party. Share tokens store the question list and a short request
  excerpt, answers and optional client note server-side for 30 days; project
  drafts stay in the browser. Round 2
  shipped with the rule engine only; that decision is recorded in
  `docs/adr/001-deterministic-analyzer.md`.
- **Scaffold.** The Next.js app was started from the standard
  `create-next-app` template and uses the framework's documented libraries. The
  analyzer, editing model, storage layer, interface, and tests were written
  during the event; no pre-existing product code was reused.
- **AI coding assistants** (OpenCode) were used for implementation, refactoring,
  and review. Their output was verified with the project's tests, type check,
  lint, and browser checks.
- **Event window.** Product work was done inside the event windows: Round 2
  (7–10 December 2026) and Round 3 (12–16 December 2026).

## Before submitting

- [x] Deploy to Vercel and use the live app URL.
- [x] Make the GitHub repository public.
- [x] Open both links with no session.
- [x] Set `NVIDIA_API` on Vercel to activate the Round 3 model path.
- [ ] Re-check paste → analyze → share → answer → copy on the deployed URL.
- [ ] Update the PDF deck (not covered here).
- [ ] Commit and push this document.
- [ ] Redeploy with the committed changes and confirm the short link and
      automatic answer merge on the live URL.
- [ ] Each participant files their own entry, with their role and the part they
      built. The event rules do not accept one submission per team.
