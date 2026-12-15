# BriefReady — Round 3 Product Submission

**Team:** Zuvaprin  
**Event:** CodeElite Pune  
**Submission deadline:** 16 December 2026, 10:00 AM IST  
**Prepared:** 14 December 2026

## 1. Project links

| Deliverable | Link |
|---|---|
| Working product | https://hackthon-lower.vercel.app/ |
| Public source repository | https://github.com/TakPrince/hackthon-lower |
| Product report | `docs/BriefReady_Round3_Product_Submission.pdf` |

The Round 1 presentation deck is kept outside the public repository because it contains personal contact details.

## 2. Executive summary

BriefReady converts an incomplete client project request into a structured, evidence-backed project brief. It identifies what the client has explicitly stated, what remains ambiguous, and what information is missing. It then produces a draft brief, prioritized clarification questions, and a deliverables checklist.

The central design principle is traceability: every extracted requirement that is presented as evidence is linked to an exact quotation and character offsets from the client's original request. Users can edit the generated brief, but cannot alter its source evidence. The product also supports client clarification through a share link and keeps version snapshots for review and approval.

## 3. Problem and solution

### Problem

Freelancers and small teams often receive informal project requests that omit important decisions about scope, deliverables, technology, deadlines, ownership, and acceptance criteria. Starting work from an incomplete request creates avoidable clarification cycles and increases the risk of scope disputes.

### Solution

BriefReady provides a structured review workflow:

1. Paste the client's request as received.
2. Analyze it into Confirmed, Unclear, and Missing requirements.
3. Inspect the evidence quote attached to each extracted requirement.
4. Review the generated brief, questions, and deliverables checklist.
5. Edit the brief while preserving the original evidence.
6. Share clarification questions with the client.
7. Save, compare, approve, or restore brief versions.

## 4. Complete feature list

### Request analysis
- Rule-based analysis works without an API key.
- Optional hosted-model extraction is available when `NVIDIA_API` is configured.
- Model output is validated against the original request; unsupported quotations are not accepted as confirmed evidence.
- Failed, timed-out, or invalid model responses fall back to the deterministic rule engine.
- Requirements are classified as Confirmed, Unclear, or Missing.
- Evidence quotes retain exact text and character offsets.
- Ambiguous terms such as “modern”, “simple”, “clean”, and “scalable” generate clarification questions.
- Missing decisions are converted into prioritized questions.
- Scope checks flag excluded features, conflicting feature statements, conflicting page counts, and selected unrecognized scope clauses.

### Brief review and editing
- Structured brief covering overview, objectives, deliverables, requirements, technical constraints, timeline/responsibilities, scope, and unresolved items.
- Editable title, brief fields, requirement wording/classification, and question text.
- Evidence quotations remain read-only.
- Editing a field away from “To be confirmed” marks it Confirmed.
- Readiness score reflects confirmed fields, confirmed requirements, and answered questions.
- Deliverables checklist supports checking, adding, and removing items.
- Copy and Markdown download use the reviewed draft.
- Reset restores the generated draft.

### Client clarification
- Share Questions creates a short link containing an opaque token rather than embedding the question text in the URL.
- The client can answer without creating an account.
- Client answers are submitted through the API and appear in the freelancer's project view.
- Matching questions are resolved and linked requirements can be confirmed.
- The client can include an optional note with the answers.
- The client-facing page is separated from the freelancer dashboard navigation.
- Legacy self-contained `?q=` links remain supported.

### Version management and project history
- Projects and editable drafts are stored in browser `localStorage`.
- Existing v1 project records are migrated to the v2 storage format.
- Users can save version snapshots, compare changes field by field, mark a version as client-approved, and restore a saved version.
- Version history is capped at 12 snapshots per project.

### Usability and accessibility
- Responsive layout with a mobile navigation experience.
- Labelled inputs, visible keyboard focus, live regions, and reduced-motion support.
- Sample requests provide a quick first-run path.
- No account is required for the core workflow.

## 5. Round 2 commitments completed in the Round 3 build

The following three planned improvements are implemented in the current product:

1. **Model-assisted extraction with deterministic fallback.** When configured, the NVIDIA NIM model is called first. The validator checks reported quotations against the original request. Unverifiable claims are downgraded or discarded, missing items from the rule engine are retained, and failures return to the deterministic analyzer.
2. **Client clarification loop.** A freelancer shares a short token link. The client answers the questions in one submission, optionally adds a note, and the freelancer's project view receives the response without requiring the client to open a separate reply link.
3. **Versioned briefs with comparison and approval.** The user can save snapshots, compare a snapshot with the current draft, mark a version as client-approved, and restore a previous version.

## 6. Additional Round 3 improvements

- **Conflict and scope-gap detection:** scope checks identify a feature described as both excluded and required, incompatible page counts, excluded features, and selected requirement-shaped clauses not recognized by the main rules.
- **Client note support:** clients can send an optional note alongside their answers; the note appears in the freelancer's response list.
- **Improved client isolation:** the client response page does not expose the freelancer dashboard navigation.
- **Storage and API hardening:** request bodies and payload shapes are validated; API errors use a shared response format; share tokens are validated before lookup.
- **Legacy compatibility:** older self-contained clarification links continue to be readable.

## 7. Technical architecture

### Technology stack

| Area | Implementation |
|---|---|
| Framework | Next.js 16 App Router |
| UI | React 19, Tailwind CSS 4 |
| Language | TypeScript |
| Model integration | NVIDIA NIM chat-completions API, optional |
| Deterministic analysis | `src/lib/analysis.ts` |
| Model validation | `src/lib/model.ts` |
| API routes | `/api/analyze`, `/api/share`, `/api/answers` |
| Browser persistence | `localStorage`, versioned project records |
| Shared server storage | Upstash Redis when configured |
| Tests | Node test runner through `tsx` |
| Deployment | Vercel |

### Request and data flow

1. The browser submits the client's request to `POST /api/analyze`.
2. The analysis adapter attempts model-assisted extraction when `NVIDIA_API` is configured.
3. The model validator checks the output and anchors evidence quotations to the source request. If the model path fails, the rule engine supplies the result.
4. The UI displays the generated result and creates an editable draft without mutating the original analysis.
5. The browser stores project history and draft versions in `localStorage`.
6. When questions are shared, `/api/share` stores the validated question payload and returns an opaque token.
7. The client submits answers and an optional note to `/api/answers`; the freelancer's project view retrieves the responses.

### Architecture diagram

```text
Client request
     |
     v
POST /api/analyze
     |
     v
Analysis adapter
     |
     +---- NVIDIA NIM (optional)
     |          |
     |          v
     |    Quote / schema validator
     |          |
     |          +---- invalid or failed ----+
     |                                      |
     +---- Deterministic rule engine <------+
                    |
                    v
       AnalysisResult + evidence
                    |
                    v
         Editable BriefDraft
            |           |
            v           v
      localStorage   Share questions
                         |
                         v
                    /api/share
                         |
                         v
                    Opaque token
                         |
                         v
                   Client page
                         |
                         v
                    /api/answers
                         |
                         v
                 Client responses
```

### Key implementation decisions

- **One analysis contract:** model and rule paths return the shared `AnalysisResult` shape, so the UI does not depend on which engine ran.
- **Evidence validation:** model quotations must be found in the original request; unsupported claims cannot remain Confirmed.
- **Immutable generated result:** user edits live in a separate `BriefDraft`, allowing reset to the generated state.
- **Derived confirmation state:** a brief field is considered confirmed when it no longer contains the “To be confirmed” placeholder.
- **Separated persistence:** project drafts and version snapshots remain in browser storage; share payloads and client answers are server-side when Redis is configured.

## 8. Testing and verification evidence

### Automated tests

The current submission record reports **71 automated tests** run through `npm test`. The test suite covers:
- deterministic analysis and scope checks;
- model response parsing and evidence validation;
- draft editing and readiness calculations;
- client question sharing and answer merging;
- version creation, comparison, approval, and restoration;
- browser storage and migration;
- Markdown export;
- a ten-request analysis corpus.

### Corpus results

The documented ten-request corpus reports:
- **95% stated-deliverable recall:** 20 of 21 explicitly named deliverables found;
- **100% quote traceability:** every evidence quote matches the original request at its recorded offsets.

The corpus is executable through `tests/corpus.test.ts`.

### Other recorded checks

The project submission notes record:
- TypeScript check: clean;
- ESLint: clean;
- production build: seven routes;
- browser smoke flow: 32/32 checks passed, including model badge, share token, client answer submission, automatic response merge, and version review.

These are project-maintained verification records. They are not represented here as a fresh independent execution by the report author. The Round 2 acceptance document separately preserves the historical Round 2 result of 58/58 tests; the current suite count is 71.

### Reproduction commands

```bash
npm install
npm run check
npm run build
npm run start
```

`npm run check` runs type checking, linting, and automated tests.

## 9. Data handling, limitations, and disclosures

### Data handling

- Project drafts, analysis results, and version snapshots are stored in the user's browser `localStorage`; there is no user account.
- When `NVIDIA_API` is configured, the original request text is sent to NVIDIA's hosted NIM API for extraction. Without the key, the deterministic rule engine runs and the request is not sent to that model provider.
- Share-question payloads are stored server-side and have a 30-day expiry when Redis is configured.
- Client-answer records are stored server-side when Redis is configured. The current Redis write does not set a matching expiry for answer records; therefore, this submission does **not** claim that answer records are automatically deleted after 30 days.
- If Redis credentials are absent, the share and answer stores use process-local memory. This fallback is suitable for local demonstration, not reliable shared production persistence.
- Share tokens are bearer links: anyone who receives a valid link can view the associated questions and submit answers. The product does not implement user authentication.

### Product limitations

- The deterministic analyzer uses defined patterns and vocabularies; unusual phrasing may be missed.
- Scope checks cover selected contradiction and unrecognized-scope patterns, not arbitrary natural-language reasoning.
- The product does not yet provide accounts, team workspaces, or server-side project history.
- Requirements cannot currently be freely added or reordered in the review interface.
- The product produces a planning brief; it does not estimate a binding project price or replace a signed statement of work.

### Research disclosure

The project includes an executable ten-request corpus. Five planned freelancer/small-team interviews were not conducted during the build window. No interview findings or user-research conclusions are claimed.

### AI tooling disclosure

OpenCode and AI coding assistants were used during implementation, refactoring, and review. Their output was checked against the repository's automated tests, type checks, linting, and recorded browser verification.

### Starting point

The application was scaffolded from the standard `create-next-app` template. The analyzer, editing model, persistence logic, application workflow, and project-specific tests were implemented for this project.

## 10. Product roadmap

| Priority | Planned development | Intended value |
|---|---|---|
| 1 | Read-only client link for an approved brief | Let clients review the final brief without copying it into another tool |
| 2 | Optional server-side workspaces and accounts | Support freelancers working with teams while retaining browser-only mode as the default |
| 3 | PDF and DOCX export from the product | Provide formatted deliverables in addition to Markdown |
| 4 | Broader scope and contradiction coverage | Improve detection beyond the current rule patterns |
| 5 | Explicit retention controls for client-answer records | Make server-side data lifecycle predictable and configurable |

## 11. Submission checklist

- [x] Working product URL documented.
- [x] Public source repository documented.
- [x] Feature list included.
- [x] Technical architecture and implementation summary included.
- [x] Three planned improvements described.
- [x] Additional Round 3 improvements described.
- [x] Testing methodology and recorded results included.
- [x] Product roadmap included.
- [x] Limitations and data-handling disclosures included.
- [ ] Team leader submits the final product link, repository link, and PDF through the official submission form before the deadline.

---

**BriefReady — CodeElite Pune, Round 3**  
**Team:** Zuvaprin  
**Source repository:** https://github.com/TakPrince/hackthon-lower
