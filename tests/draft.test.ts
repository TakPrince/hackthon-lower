import test from "node:test";
import assert from "node:assert/strict";

import { runAnalysis } from "../src/lib/analysis";
import {
  BRIEF_FIELDS,
  addDeliverable,
  addQuestion,
  calculateReadiness,
  fieldStatus,
  isDraftEdited,
  removeDeliverable,
  removeQuestion,
  setBriefField,
  setQuestion,
  setRequirement,
  toDraft,
  toggleDeliverable,
} from "../src/lib/draft";
import { parseStoredProjects } from "../src/lib/storage";

const VAGUE =
  "Build a modern website quickly. Include a contact form and finish it by 20 December 2026.";

test("toDraft copies the generated brief without mutating it", async () => {
  const result = await runAnalysis(VAGUE);
  const draft = toDraft(result);

  assert.equal(draft.brief.title, result.brief.title);
  assert.equal(draft.requirements.length, result.requirements.length);
  assert.equal(draft.questions.length, result.questions.length);
  assert.ok(draft.deliverables.length > 0, "expected seeded deliverables");

  draft.brief.objectives = "changed";
  assert.notEqual(result.brief.objectives, "changed");
});

test("every draft question starts unresolved so the brief can earn readiness", async () => {
  const result = await runAnalysis(VAGUE);
  const draft = toDraft(result);

  assert.ok(draft.questions.every((question) => question.resolved === false));
});

test("editing a field past 'to be confirmed' raises readiness", async () => {
  const result = await runAnalysis(VAGUE);
  const draft = toDraft(result);

  const target = BRIEF_FIELDS.find(
    (field) => fieldStatus(draft.brief[field.key]) === "unconfirmed"
  );
  assert.ok(target, "expected at least one unconfirmed brief field");

  const before = calculateReadiness(draft);
  const next = setBriefField(
    draft,
    target.key,
    "Live by 20 December 2026; content owned by the client."
  );
  const after = calculateReadiness(next);

  assert.equal(fieldStatus(next.brief[target.key]), "confirmed");
  assert.ok(
    after.percent > before.percent,
    `readiness did not rise: ${before.percent} -> ${after.percent}`
  );
  assert.equal(after.confirmedFields, before.confirmedFields + 1);
});

test("marking a question answered raises readiness and counts as resolved", async () => {
  const result = await runAnalysis(VAGUE);
  const draft = toDraft(result);
  const question = draft.questions[0];
  assert.ok(question, "expected at least one question");

  const before = calculateReadiness(draft);
  const after = calculateReadiness(setQuestion(draft, question.id, { resolved: true }));

  assert.equal(after.resolvedQuestions, before.resolvedQuestions + 1);
  assert.ok(after.percent > before.percent);
});

test("question text can be edited, added and removed", async () => {
  const result = await runAnalysis(VAGUE);
  const draft = toDraft(result);
  const first = draft.questions[0];

  const edited = setQuestion(draft, first.id, { question: "Which pages are needed?" });
  assert.equal(edited.questions[0].question, "Which pages are needed?");

  const added = addQuestion(edited, "Who provides the content?");
  assert.equal(added.questions.length, edited.questions.length + 1);
  const custom = added.questions[added.questions.length - 1];
  assert.equal(custom.question, "Who provides the content?");

  const removed = removeQuestion(added, custom.id);
  assert.equal(removed.questions.length, edited.questions.length);

  assert.equal(addQuestion(edited, "   ").questions.length, edited.questions.length);
});

test("requirement classification and wording can be edited", async () => {
  const result = await runAnalysis("Build a modern website quickly.");
  const draft = toDraft(result);
  const missing = draft.requirements.find((item) => item.classification === "Missing");
  assert.ok(missing, "expected a Missing requirement");

  const before = calculateReadiness(draft);
  const next = setRequirement(draft, missing.id, {
    classification: "Confirmed",
    description: "Client confirmed this in the kickoff call.",
  });

  const updated = next.requirements.find((item) => item.id === missing.id);
  assert.equal(updated?.classification, "Confirmed");
  assert.equal(updated?.description, "Client confirmed this in the kickoff call.");
  assert.ok(calculateReadiness(next).percent > before.percent);
});

test("deliverables can be checked, added and removed", async () => {
  const result = await runAnalysis(VAGUE);
  const draft = toDraft(result);
  const item = draft.deliverables[0];
  assert.ok(item, "expected a seeded deliverable");

  const checked = toggleDeliverable(draft, item.id);
  assert.equal(checked.deliverables[0].checked, true);
  assert.equal(toggleDeliverable(checked, item.id).deliverables[0].checked, false);

  const added = addDeliverable(draft, "Admin dashboard");
  const custom = added.deliverables[added.deliverables.length - 1];
  assert.equal(custom.origin, "custom");
  assert.equal(custom.checked, false);

  const removed = removeDeliverable(added, custom.id);
  assert.equal(removed.deliverables.length, draft.deliverables.length);
});

test("isDraftEdited ignores the timestamp and detects real edits", async () => {
  const result = await runAnalysis(VAGUE);
  const draft = toDraft(result);

  assert.equal(isDraftEdited(draft, result), false);
  assert.equal(isDraftEdited(setBriefField(draft, "objectives", "Ship a site"), result), true);
  assert.equal(
    isDraftEdited(toDraft(result), result),
    false,
    "a fresh draft must not look edited"
  );
});

test("legacy v1 projects are migrated with a derived draft", async () => {
  const result = await runAnalysis(VAGUE);
  const legacy = JSON.stringify([
    {
      id: "legacy-1",
      createdAt: "2026-12-01T10:00:00.000Z",
      originalRequest: result.originalRequest,
      status: result.status,
      title: result.brief.title,
      result,
    },
  ]);

  const projects = parseStoredProjects(null, legacy);
  assert.equal(projects.length, 1);
  assert.equal(projects[0].id, "legacy-1");
  assert.equal(projects[0].draft.brief.title, result.brief.title);
  assert.equal(projects[0].draft.requirements.length, result.requirements.length);
});

test("v2 projects keep their edited draft and tolerate malformed storage", async () => {
  const result = await runAnalysis(VAGUE);
  const draft = toDraft(result);
  const edited = setBriefField(draft, "objectives", "Ship a booking site by March.");

  const stored = JSON.stringify([
    {
      id: "v2-1",
      createdAt: "2026-12-02T10:00:00.000Z",
      updatedAt: "2026-12-02T11:00:00.000Z",
      originalRequest: result.originalRequest,
      status: result.status,
      title: edited.brief.title,
      result,
      draft: edited,
    },
  ]);

  const projects = parseStoredProjects(stored, null);
  assert.equal(projects.length, 1);
  assert.equal(projects[0].draft.brief.objectives, "Ship a booking site by March.");

  assert.deepEqual(parseStoredProjects("{not json", null), []);
  assert.deepEqual(parseStoredProjects(null, null), []);
});
