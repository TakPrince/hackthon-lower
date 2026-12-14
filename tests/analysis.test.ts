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

test("a feature that is only excluded is not reported as Confirmed", async () => {
  const result = await runAnalysis(
    "Create a website with no shopping cart, but users can browse products."
  );
  const cart = result.requirements.find((item) => item.title === "Shopping cart");
  assert.equal(cart?.classification, "Unclear");
  assert.match(cart?.clarificationNeeded ?? "", /included or left out/i);
  const question = result.questions.find((item) =>
    item.relatedRequirementIds.includes(cart?.id ?? "")
  );
  assert.ok(question, "the excluded feature must produce a client question");
  assert.match(question.question, /included or left out/i);
  assertEvidenceIsAccurate(result);
});

test("a contradiction on the next sentence is reported as a conflict", async () => {
  const result = await runAnalysis("Build a site without login. Login is required.");
  assert.ok(
    result.requirements.some((item) => item.title === "Conflicting scope: User login")
  );
  assert.equal(
    result.requirements.find((item) => item.title === "User login")?.classification,
    "Confirmed"
  );
  assertEvidenceIsAccurate(result);
});

test("the checklist does not call unrecognised scope complete", async () => {
  const result = await runAnalysis(
    "Create an e-commerce website with product search. Also add an AI recommendation engine for shoppers."
  );
  const row = result.checklist.find(
    (item) => item.title === "Scope and deliverables defined"
  );
  assert.equal(row?.status, "needs_confirmation");
  assert.equal(row?.classification, "Unclear");
});

test("a feature both excluded and required is flagged with both quotes", async () => {
  const result = await runAnalysis(
    "Build a simple e-commerce site with no shopping cart, but customers must be able to buy products with a cart by Friday."
  );
  const conflict = result.requirements.find((item) =>
    item.title.startsWith("Conflicting scope: Shopping cart")
  );
  assert.equal(conflict?.classification, "Unclear");
  assert.equal(conflict?.evidence.length, 2);
  assert.ok(result.questions.some((q) => q.relatedRequirementIds.includes(conflict?.id ?? "")));
  assertEvidenceIsAccurate(result);
});

test("two different page counts are reported as a conflict", async () => {
  const result = await runAnalysis(
    "Build a 5-page website for a client, and also deliver a 3-page version by Friday."
  );
  const conflict = result.requirements.find(
    (item) => item.title === "Conflicting scope: Pages"
  );
  assert.equal(conflict?.classification, "Unclear");
  assert.equal(conflict?.evidence.length, 2);
  assertEvidenceIsAccurate(result);
});

test("an unrecognised scope clause is quoted and asked about, not dropped", async () => {
  const result = await runAnalysis(
    "Create an e-commerce website with product search. Also add an AI recommendation engine for shoppers."
  );
  const scope = result.requirements.find((item) =>
    item.title.startsWith("Unrecognised scope:")
  );
  assert.equal(scope?.classification, "Unclear");
  assert.match(scope?.evidence[0]?.quote ?? "", /AI recommendation engine/);
  assert.ok(result.questions.some((q) => q.relatedRequirementIds.includes(scope?.id ?? "")));
  assertEvidenceIsAccurate(result);
});

test("a vague design clause already covered by a rule is not re-flagged as new scope", async () => {
  const result = await runAnalysis(
    "Create an e-commerce website with product search. The design should be simple."
  );
  assert.equal(
    result.requirements.some((item) => item.title.startsWith("Unrecognised scope:")),
    false
  );
});

test("unrecognised scope is capped at three items", async () => {
  const result = await runAnalysis(
    "Build a website. Add an AI chatbot. Add a loyalty programme. Add a video portal. Add a voicemail system."
  );
  assert.equal(
    result.requirements.filter((item) => item.title.startsWith("Unrecognised scope:")).length,
    3
  );
  assertEvidenceIsAccurate(result);
});
