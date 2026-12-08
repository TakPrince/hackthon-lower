# ADR 001 — Deterministic analyzer instead of a hosted LLM

**Status:** Accepted · 8 December 2026
**Context:** Round 1 planned an LLM with structured JSON output, plus a
rule-based vague-term fallback, behind a server-side API key.

## Decision

The Round 2 build ships a deterministic, rule-based analyzer
(`src/lib/analysis.ts`, `runAnalysis`). No external model is called.

## Why

- **Traceability is structural, not hoped for.** Every Confirmed and Unclear
  item is produced together with an exact character span from the request. There
  is no paraphrase step that could drift from the source, so the Round 1 target
  of "100% of items carry an exact quote" holds by construction.
- **The demo cannot fail at judging time.** No key, no quota, no network
  dependency, no latency, no cost per request.
- **It is testable.** Scenario tests assert exact offsets and classifications;
  an LLM path would need recorded fixtures and still be non-deterministic.
- **No request text leaves the machine.** The privacy claim in the Round 1 deck
  becomes stronger than planned.

## Trade-off

Recall is lower on paraphrased or unusual requests: the engine recognises known
project types, scope patterns, dates, features, and vague terms. It prefers to
downgrade to Missing rather than guess, which is the behaviour the product is
about.

## Consequences

- `runAnalysis` stays the single swap point: an LLM can be added behind the same
  `AnalysisResult` contract, with the existing span validator rejecting any
  quote not found in the request.
- This is disclosed as change #1 from the Round 1 plan, and is the first Round 3
  proposal (LLM extraction with the rule engine as fallback).
