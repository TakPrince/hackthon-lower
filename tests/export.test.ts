import test from "node:test";
import assert from "node:assert/strict";

import { runAnalysis } from "../src/lib/analysis";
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
