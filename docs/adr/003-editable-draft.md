# ADR 003 — Editable draft layered over an immutable generated result

**Status:** Accepted · 8 December 2026
**Context:** Round 1 promised an "editable brief" and "edit-aware copy and
export"; Round 2 requires "the user must be able to edit the result and copy it".

## Decision

The analyzer output (`AnalysisResult`) is never mutated. A separate `BriefDraft`
holds everything the user can change: the eight brief fields plus title,
requirement wording and classification, question text and resolution state, and
the deliverables checklist. Storage keeps both: `{ result, draft }`.

**Evidence quotes are immutable.** The user edits the interpretation, never the
quoted text. Removing that rule would break the traceability claim the product
is built on.

Field status is derived, not stored: a field is `confirmed` once it no longer
reads "To be confirmed". Editing therefore *is* confirmation, which is what makes
the readiness score move as the user works.

## Why

- **Reset is free.** "Reset to generated" is `toDraft(result)`; no diffing or
  undo stack is needed.
- **Export is honest.** Copy and download serialise the draft, so what the user
  sees is what they get, and the footer records that it was edited.
- **Migration is safe.** v1 records have no draft, so one is derived on read.
- **Failure is contained.** A draft is a plain data object, so a broken record is
  discarded and regenerated instead of breaking the page.

## Consequences

- Readiness blends three things the reviewer controls: confirmed brief fields,
  confirmed requirements, and answered questions. The analysis-derived
  "Evidence checks" section is now informational and no longer owns the number.
- Requirements cannot be added or reordered yet — only edited. Out of scope for
  this round.
