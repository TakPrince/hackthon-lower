import test from "node:test";
import assert from "node:assert/strict";

import {
  answersByQuestionText,
  applyClientAnswers,
  createClientResponse,
  decodeAnswers,
  decodeShare,
  encodeAnswers,
  encodeShare,
  parseSharedQuestions,
} from "../src/lib/clarification";
import { toDraft } from "../src/lib/draft";
import { runAnalysis } from "../src/lib/analysis";

test("share links use short ids and round-trip through Unicode", () => {
  const share = {
    p: "project_1",
    t: "Café website — phase 1",
    r: "Build a site with a contact form.",
    q: [{ id: "q1", question: "Which pages? Précisément?" }],
  };
  const decoded = decodeShare(encodeShare(share));
  // Question ids are remapped to position numbers in the URL.
  assert.deepEqual(decoded, {
    ...share,
    q: [{ id: "1", question: "Which pages? Précisément?" }],
  });

  // Old verbose links still decode.
  const oldEncoded = Buffer.from(
    JSON.stringify({
      p: "project_1",
      t: "Old",
      q: [{ id: "q9", question: "Legacy question?" }],
    })
  )
    .toString("base64url");
  assert.deepEqual(decodeShare(oldEncoded), {
    p: "project_1",
    t: "Old",
    r: undefined,
    q: [{ id: "q9", question: "Legacy question?" }],
  });

  const answers = { p: "project_1", a: { q1: "Home, À propos, Contact" } };
  assert.deepEqual(decodeAnswers(encodeAnswers(answers)), answers);

  assert.equal(decodeShare("%%%"), null);
  assert.equal(decodeAnswers("x".repeat(13_000)), null);
  assert.equal(decodeAnswers(null), null);
});

test("share payload validation caps text and accepts both question shapes", () => {
  const parsed = parseSharedQuestions({
    p: "project_1",
    t: "Café",
    r: "x".repeat(400),
    q: Array.from({ length: 25 }, (_, index) => ({
      i: String(index + 1),
      x: `Question ${index}`,
    })),
  });
  assert.ok(parsed);
  assert.equal(parsed.q.length, 20);
  assert.equal(parsed.q[0].id, "1");
  assert.equal(parsed.r?.length, 300);
  assert.equal(parsed.t, "Café");

  assert.deepEqual(
    parseSharedQuestions({
      p: "project_1",
      t: "Old",
      q: [{ id: "q9", question: "Legacy?" }],
    })?.q,
    [{ id: "q9", question: "Legacy?" }]
  );
  assert.equal(parseSharedQuestions({ p: "x", t: "y", q: "no" }), null);
  assert.equal(parseSharedQuestions({ p: "x".repeat(201), t: "y", q: [] }), null);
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

test("API answers map by question text, then by position", async () => {
  const result = await runAnalysis("Build a modern website quickly.");
  const draft = toDraft(result);
  const [first, second] = draft.questions;

  const mapped = answersByQuestionText(draft, [
    { question: first.question, answer: "Home and Contact" },
    { question: "A question edited after the link was shared", answer: "Older" },
  ]);
  assert.deepEqual(mapped, {
    [first.id]: "Home and Contact",
    [second.id]: "Older",
  });

  const resolved = applyClientAnswers(draft, mapped);
  assert.equal(
    resolved.questions.find((item) => item.id === first.id)?.resolved,
    true
  );
  assert.deepEqual(
    answersByQuestionText(draft, [{ question: "unknown", answer: "  " }]),
    {}
  );
});

test("short answer keys map to draft question ids and record a response", async () => {
  const result = await runAnalysis("Build a modern website quickly.");
  const draft = toDraft(result);
  const shortAnswers = { "1": "Home and Contact" };

  const response = createClientResponse(shortAnswers, draft);
  assert.equal(response.answers.length, 1);
  assert.equal(response.answers[0].question, draft.questions[0].question);
  assert.equal(response.answers[0].answer, "Home and Contact");
  assert.ok(response.receivedAt);
  assert.ok(response.id.startsWith("response_"));

  const remapped = applyClientAnswers(draft, { "1": "Home and Contact" });
  // The short key "1" must not be applied directly; real ids are q1, q2, ...
  assert.equal(remapped, draft);
});

test("a client note survives the fallback answer link", () => {
  const decoded = decodeAnswers(
    encodeAnswers({
      p: "project_1",
      a: { "1": "Home" },
      n: "Please keep the budget low.",
    })
  );
  assert.equal(decoded?.n, "Please keep the budget low.");
  assert.deepEqual(decoded?.a, { "1": "Home" });
});

test("long answers plus a note survive the fallback link", () => {
  const long = "x".repeat(4000);
  const encoded = encodeAnswers({
    p: "project_1",
    a: { "1": long, "2": long },
    n: long,
  });
  const decoded = decodeAnswers(encoded);

  assert.ok(decoded, "the fallback link must still decode");
  assert.equal(decoded?.n?.length, 4000);
  assert.equal(decoded?.a["1"].length, 4000);
  assert.equal(decoded?.a["2"].length, 4000);
});

test("a note-only reply is recorded without changing the draft", async () => {
  const result = await runAnalysis("Build a modern website quickly.");
  const draft = toDraft(result);

  const response = createClientResponse({}, draft, "Please keep the budget low.");
  assert.equal(response.answers.length, 0);
  assert.equal(response.note, "Please keep the budget low.");
  assert.equal(applyClientAnswers(draft, {}), draft);
});
