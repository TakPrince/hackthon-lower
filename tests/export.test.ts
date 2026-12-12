import test from "node:test";
import assert from "node:assert/strict";

import { runAnalysis } from "../src/lib/analysis";
import {
  addDeliverable,
  setBriefField,
  setQuestion,
  toDraft,
  toggleDeliverable,
} from "../src/lib/draft";
import { resultToFileName, resultToMarkdown } from "../src/lib/export";

test("markdown export contains every major section of the brief", async () => {
  const result = await runAnalysis(
    "Create an e-commerce website with product search, user login and payment integration. The design should be simple."
  );
  const markdown = resultToMarkdown(result);

  for (const heading of [
    "# E-Commerce Website",
    "## Original request",
    "## Project overview",
    "## Objectives",
    "## Confirmed deliverables",
    "## Confirmed requirements",
    "## Technical constraints",
    "## Timeline and responsibilities",
    "## Scope of work",
    "## Unresolved requirements",
    "## Ambiguities",
    "## Clarifying questions",
    "## Readiness checklist",
  ]) {
    assert.ok(markdown.includes(heading), `missing heading: ${heading}`);
  }

  assert.match(markdown, /Product search/);
  assert.match(markdown, /Payment provider/);
  assert.match(markdown, /Stripe/);
  assert.match(markdown, /simple/);
});

test("markdown export fills empty brief fields with a placeholder", async () => {
  const result = await runAnalysis("Make it better.");
  const markdown = resultToMarkdown(result);

  assert.match(markdown, /_To be confirmed_/);
  assert.match(markdown, /## Clarifying questions/);
});

test("export file name is derived from the brief title", async () => {
  const result = await runAnalysis(
    "Build a 5-page portfolio website using Next.js. Include Home, About, Projects, Blog and Contact pages."
  );

  assert.equal(resultToFileName(result), "portfolio-website.md");
});

test("edited drafts are exported instead of the generated values", async () => {
  const result = await runAnalysis(
    "Build a modern website quickly. Include a contact form."
  );
  const draft = setBriefField(
    toDraft(result),
    "timelineAndResponsibilities",
    "Live by 20 December 2026. Client owns content."
  );

  const markdown = resultToMarkdown(result, draft);
  assert.match(markdown, /Live by 20 December 2026\. Client owns content\./);
  assert.doesNotMatch(markdown, /To be confirmed: no deadline/);
  assert.match(markdown, /reviewed and edited by the user/);
});

test("deliverables checklist and answered questions appear in the export", async () => {
  const result = await runAnalysis(
    "Create an e-commerce website with product search, user login and payment integration."
  );
  const draft = toDraft(result);
  const first = draft.deliverables[0];
  assert.ok(first, "expected a seeded deliverable");

  const withChecked = toggleDeliverable(draft, first.id);
  const withCustom = addDeliverable(withChecked, "Admin dashboard");
  const question = withCustom.questions[0];
  const withAnswer = setQuestion(withCustom, question.id, {
    resolved: true,
    answer: "Use Stripe.",
  });

  const markdown = resultToMarkdown(result, withAnswer);

  assert.match(markdown, /## Deliverables checklist \(\d+\/\d+\)/);
  assert.match(markdown, /- \[x\] /);
  assert.match(markdown, /- \[ \] Admin dashboard/);
  assert.match(markdown, /### Answered during review/);
  assert.match(markdown, /  - Answer: Use Stripe\./);
  assert.match(markdown, new RegExp(`- ${question.question.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
});

test("export file name follows the edited brief title", async () => {
  const result = await runAnalysis("Build a modern website quickly.");
  const draft = setBriefField(toDraft(result), "title", "Acme Launch Site");

  assert.equal(resultToFileName(result, draft), "acme-launch-site.md");
});
