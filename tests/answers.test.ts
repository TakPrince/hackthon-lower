import test from "node:test";
import assert from "node:assert/strict";

import {
  addResponse,
  getResponses,
  getShare,
  saveShare,
} from "../src/lib/client-store";

const PROJECT = `test_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

test("responses are saved and fetched per project", async () => {
  assert.deepEqual(await getResponses(PROJECT), []);

  const first = await addResponse(PROJECT, {
    id: "r1",
    receivedAt: "2026-12-13T10:00:00.000Z",
    answers: [{ question: "Q1", answer: "A1" }],
  });
  assert.equal(first.length, 1);
  assert.equal(first[0].answers[0].answer, "A1");

  const second = await addResponse(PROJECT, {
    id: "r2",
    receivedAt: "2026-12-13T10:05:00.000Z",
    answers: [{ question: "Q2", answer: "A2" }],
  });
  assert.equal(second.length, 2);
  assert.deepEqual(await getResponses(PROJECT), second);
});

test("responses are isolated between projects", async () => {
  const other = `${PROJECT}_other`;
  assert.deepEqual(await getResponses(other), []);
  assert.equal((await getResponses(PROJECT)).length, 2);
});

test("a client note is stored with the response", async () => {
  const noteProject = `${PROJECT}_note`;
  const saved = await addResponse(noteProject, {
    id: "response_note",
    receivedAt: "2026-12-13T10:10:00.000Z",
    answers: [],
    note: "Please keep the budget low.",
  });

  assert.equal(saved[0].note, "Please keep the budget low.");
  assert.deepEqual(await getResponses(noteProject), saved);
});

test("shares are stored under opaque, isolated tokens", async () => {
  const share = {
    p: PROJECT,
    t: "Short link test",
    q: [{ id: "1", question: "Which pages?" }],
  };
  const token = await saveShare(share);
  assert.match(token, /^[a-z0-9]{12}$/);
  assert.deepEqual(await getShare(token), share);

  const second = await saveShare({ ...share, t: "Another" });
  assert.notEqual(token, second);
  assert.equal((await getShare(second))?.t, "Another");
  assert.equal(await getShare("abc"), null);
  assert.equal(await getShare("z".repeat(12)), null);
});
