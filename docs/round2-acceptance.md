# Round 2 acceptance criteria

Derived from the Round 2 submission email and the Round 1 deck. Each item lists
the exact step a judge can repeat in a private window. Verified on 8 December
2026 against the production build (`npm run build` → `npm start`).

## Core workflow

- [x] **A vague request produces a draft brief.** Paste
      `Build a modern website quickly.` → **Analyze request** → a brief appears
      with overview, deliverables, scope, and timeline.
- [x] **Confirmed requirements carry a quote.** Every requirement card shows
      the exact phrase from the original request and its character offsets.
- [x] **Unclear wording is flagged.** `modern` is listed as an ambiguity with a
      clarification question.
- [x] **Missing decisions are named.** Pages, features, and definition of done
      appear as Missing requirements.
- [x] **The original request is quoted.** The "Original request" panel shows the
      text unchanged, and evidence quotes match it exactly.
- [x] **Deliverables checklist exists and responds.** Check an item → the
      counter updates; open a custom item with **Edit brief** → **Add**.
- [x] **Client questions are generated.** Prioritised questions, each with a
      rationale, plus **Mark answered** and **Add question**.

## Edit and copy (the explicit Round 2 requirement)

- [x] **The result is editable.** **Edit brief** turns the title, all eight
      brief fields, requirement wording, requirement classification, and
      question text into inputs.
- [x] **Editing confirms.** A field that stops saying "To be confirmed" flips to
      **Confirmed** and raises the readiness score (observed 24% → 35% after two
      fields).
- [x] **Copy reflects the edit.** **Copy brief** writes the edited Markdown,
      including the deliverables checklist and an "edited by the user" footer.
- [x] **Download reflects the edit.** **Download .md** uses the edited title as
      the filename.
- [x] **Quotes cannot be edited.** Evidence blocks are labelled read-only, so
      traceability survives editing.
- [x] **Reset works.** **Reset to generated** restores the analyzer output.

## Persistence and usability

- [x] **Edits survive reload.** Edit → reload the project URL → the edited value
      is still there.
- [x] **Edits survive reopening.** Dashboard → **Open** → edited brief loads.
- [x] **Old history still opens.** v1 `localStorage` records are migrated to v2
      with a derived draft.
- [x] **No sign-in.** Every screen, including the API, is reachable without an
      account.
- [x] **No walkthrough needed.** The analyze page offers four labelled sample
      requests, so the first action is one click.
- [x] **Mobile works.** 390×844 run passes with no horizontal overflow.

## Verification evidence

| Check | Command / method | Result |
| --- | --- | --- |
| Types | `npx tsc --noEmit` | clean |
| Lint | `npm run lint` | clean |
| Unit tests | `npm test` | 58/58 pass (37 at Round 2 + 21 for the Round 3 additions) |
| Corpus | `tests/corpus.test.ts` | 10 requests, 95% deliverable recall, 100% quote traceability |
| Build | `npm run build` | 7 routes, no warnings |
| Browser E2E | headless Chromium, desktop + mobile | 22/22 pass |
| Round 3 browser smoke | headless Chromium, short link + one-click send with note + auto-merge + versions | 32/32 pass, no console errors |
| Review flow | requirement edit, add/remove, reset | 10/10 pass |
| Console | hydration/console errors during flow | none |

## Not in scope this round

Real LLM extraction, accounts, server-side storage, shareable clarification
links, version history, DOCX/PDF brief export. These are the Round 3 proposals.
