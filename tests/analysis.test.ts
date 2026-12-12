import test from "node:test";
import assert from "node:assert/strict";

import { runAnalysis } from "../src/lib/analysis";
import type { AnalysisResult } from "../src/lib/types";

function assertEvidenceIsAccurate(result: AnalysisResult) {
  const allEvidence = [
    ...result.requirements.flatMap((item) => item.evidence),
    ...result.ambiguities.map((item) => item.evidence),
    ...result.questions.flatMap((item) => item.evidence),
    ...result.checklist.flatMap((item) => item.evidence),
  ];

  for (const evidence of allEvidence) {
    assert.equal(
      result.originalRequest.slice(evidence.start, evidence.end),
      evidence.quote,
      `evidence "${evidence.quote}" does not match its offsets`
    );
  }
}

const vague = "Build a modern website quickly.";
const portfolio =
  "Build a 5-page portfolio website using Next.js and Tailwind CSS. Include Home, About, Projects, Blog and Contact pages. Complete it by 20 December 2026.";
const ecommerce =
  "Create an e-commerce website with product search, user login and payment integration. The design should be simple.";
const insufficient = "Make it better.";

test("vague website request yields a partial brief with gaps", async () => {
  const result = await runAnalysis(vague);

  assert.equal(result.status, "success");
  assert.equal(result.brief.title, "Website");

  const projectType = result.requirements.find(
    (item) => item.kind === "project_type"
  );
  assert.ok(projectType);
  assert.equal(projectType.classification, "Confirmed");

  const deadline = result.requirements.find((item) => item.kind === "deadline");
  assert.ok(deadline);
  assert.equal(deadline.classification, "Unclear");

  assert.ok(
    result.requirements.some(
      (item) => item.classification === "Missing" && item.title === "Pages"
    )
  );
  assert.ok(
    result.requirements.some(
      (item) => item.classification === "Missing" && item.title === "Features"
    )
  );
  assert.ok(result.ambiguities.some((item) => item.term === "modern"));
  assert.ok(result.questions.length >= 3);
  assertEvidenceIsAccurate(result);
});

test("detailed portfolio request is fully confirmed", async () => {
  const result = await runAnalysis(portfolio);

  assert.equal(result.status, "success");
  assert.equal(result.brief.title, "Portfolio Website");
  assert.equal(result.ambiguities.length, 0);
  assert.equal(result.questions.length, 0);

  const deadline = result.requirements.find((item) => item.kind === "deadline");
  assert.equal(deadline?.classification, "Confirmed");
  assert.equal(deadline?.description, "20 December 2026");

  const tech = result.requirements.find((item) => item.kind === "technology");
  assert.equal(tech?.description, "Next.js, Tailwind CSS");

  const pages = result.requirements.find((item) => item.kind === "pages");
  assert.ok(pages);
  assert.match(pages.description, /5 pages/);
  assert.match(pages.description, /Home/);
  assert.match(pages.description, /Contact/);
  assert.doesNotMatch(
    pages.description,
    /Portfolio/,
    "the project type should not be counted as a page"
  );

  assert.ok(result.checklist.length > 0);
  assertEvidenceIsAccurate(result);
});

test("e-commerce request detects missing provider and vague design", async () => {
  const result = await runAnalysis(ecommerce);

  assert.equal(result.status, "success");
  assert.equal(result.brief.title, "E-Commerce Website");

  assert.ok(
    result.requirements.some(
      (item) =>
        item.title === "Payment integration" &&
        item.classification === "Confirmed"
    )
  );

  const provider = result.requirements.find(
    (item) => item.title === "Payment provider"
  );
  assert.equal(provider?.classification, "Missing");

  assert.ok(result.ambiguities.some((item) => item.term === "simple"));
  assert.ok(result.questions.length >= 2);
  assertEvidenceIsAccurate(result);
});

test("mentions of a payment provider are confirmed, not duplicated as tech", async () => {
  const result = await runAnalysis(
    "Build a store with checkout using Stripe and Next.js."
  );

  const provider = result.requirements.find(
    (item) => item.title === "Payment provider"
  );
  assert.equal(provider?.classification, "Confirmed");
  assert.equal(provider?.description, "Stripe");

  const tech = result.requirements.find((item) => item.kind === "technology");
  assert.equal(tech?.description, "Next.js");
  assertEvidenceIsAccurate(result);
});

test("descriptive request without a named product still produces a brief", async () => {
  const result = await runAnalysis(
    "Create a dashboard for our logistics team with login, notifications and CSV uploads. Deliver it in 3 weeks using React and Supabase."
  );

  assert.equal(result.status, "success");
  assert.equal(result.brief.title, "Dashboard");
  assert.ok(
    result.requirements.some((item) => item.title === "Notifications")
  );
  assert.ok(result.requirements.some((item) => item.title === "File uploads"));

  const deadline = result.requirements.find((item) => item.kind === "deadline");
  assert.equal(deadline?.classification, "Confirmed");

  // "login" is a feature here, not a page.
  assert.equal(
    result.requirements.find((item) => item.kind === "pages"),
    undefined
  );
  assertEvidenceIsAccurate(result);
});

test("too little detail returns insufficient information", async () => {
  const result = await runAnalysis(insufficient);

  assert.equal(result.status, "insufficient_information");
  assert.equal(result.requirements.length, 0);
  assert.equal(result.ambiguities.length, 0);
  assert.equal(result.brief.title, "");
  assert.equal(result.questions.length, 5);
});

test("empty input returns insufficient information", async () => {
  const result = await runAnalysis("   ");

  assert.equal(result.status, "insufficient_information");
  assert.equal(result.originalRequest, "");
  assert.equal(result.questions.length, 5);
});

test("leading and trailing whitespace do not shift evidence offsets", async () => {
  const result = await runAnalysis("   Build a website with a contact form.   ");
  assert.equal(result.originalRequest, "Build a website with a contact form.");
  assert.ok(result.requirements.flatMap((item) => item.evidence).length > 0);
  assertEvidenceIsAccurate(result);
});

test("a date without a prefix is still a confirmed deadline", async () => {
  const result = await runAnalysis("Build a shop. Finish 20 December 2026.");
  const deadline = result.requirements.find((item) => item.kind === "deadline");
  assert.equal(deadline?.classification, "Confirmed");
  assert.equal(deadline?.description, "20 December 2026");
  assertEvidenceIsAccurate(result);
});

test("the unresolved text names Missing and Unclear items separately", async () => {
  const result = await runAnalysis(
    "Build an e-commerce website with payments. It should look modern. Finish 20 December 2026."
  );
  const text = result.brief.unresolvedRequirements;
  const missing = result.requirements.filter(
    (item) => item.classification === "Missing"
  );
  const unclear = result.requirements.filter(
    (item) => item.classification === "Unclear"
  );
  assert.ok(missing.length > 0 && unclear.length > 0);
  assert.ok(text.startsWith("Missing: "));
  assert.ok(text.includes("Needs confirmation: "));
  for (const item of missing) assert.ok(text.includes(item.title));
  for (const item of unclear) assert.ok(text.includes(item.title));
});
