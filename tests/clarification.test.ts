import test from "node:test";
import assert from "node:assert/strict";

import {
  applyClientAnswers,
  decodeAnswers,
  decodeShare,
  encodeAnswers,
  encodeShare,
} from "../src/lib/clarification";
import { toDraft } from "../src/lib/draft";
import { runAnalysis } from "../src/lib/analysis";

test("share and answer links round-trip through Unicode and reject junk", () => {
  const share = {
    p: "project_1",
    t: "Café website — phase 1",
    r: "Build a site with a contact form.",
    q: [{ id: "q1", question: "Which pages? Précisément?" }],
  };
  const decoded = decodeShare(encodeShare(share));
  assert.deepEqual(decoded, share);

  const answers = { p: "project_1", a: { q1: "Home, À propos, Contact" } };
  assert.deepEqual(decodeAnswers(encodeAnswers(answers)), answers);

  assert.equal(decodeShare("%%%"), null);
  assert.equal(decodeAnswers("x".repeat(13_000)), null);
  assert.equal(decodeAnswers(null), null);
});

test("client answers resolve questions and confirm linked requirements", async () => {
  const result = await runAnalysis("Build a modern website quickly.");
  const generated = toDraft(result);
  const unresolved =
    generated.requirements.find((item) => item.classification !== "Confirmed") ??
    generated.requirements[0];
  // Link the first question to an unresolved requirement so the merge is
  // asserted independently of which question the rule engine produces first.
  const draft = {
    ...generated,
    questions: generated.questions.map((question, index) =>
      index === 0
        ? { ...question, relatedRequirementIds: [unresolved.id] }
        : question
    ),
  };
  const target = draft.questions[0];
  const requirement = draft.requirements.find((item) => item.id === unresolved.id)!;
  const originalEvidence = JSON.stringify(requirement.evidence);

  const answered = applyClientAnswers(draft, {
    [target.id]: "Ship by 20 December.",
  });

  const updatedQuestion = answered.questions.find((item) => item.id === target.id);
  assert.equal(updatedQuestion?.resolved, true);
  assert.equal(updatedQuestion?.answer, "Ship by 20 December.");

  const updatedRequirement = answered.requirements.find(
    (item) => item.id === requirement.id
  );
  assert.equal(updatedRequirement?.classification, "Confirmed");
  assert.ok(updatedRequirement?.description.includes("Client answer:"));
  assert.equal(JSON.stringify(updatedRequirement?.evidence), originalEvidence);

  const untouched = applyClientAnswers(draft, { unknown: "ignored" });
  assert.deepEqual(untouched, draft);
});
