import test from "node:test";
import assert from "node:assert/strict";

import { runAnalysis } from "../src/lib/analysis";
import type { Evidence } from "../src/lib/types";
import { CORPUS } from "./fixtures/corpus";

/** Every quote the engine reports must be an exact slice of the request. */
function assertQuotesExist(request: string, evidence: Evidence[], where: string) {
  for (const span of evidence) {
    assert.ok(span.quote.length > 0, `${where}: empty quote`);
    assert.ok(
      span.start >= 0 && span.end <= request.length && span.start < span.end,
      `${where}: span ${span.start}-${span.end} outside the request`
    );
    assert.equal(
      request.slice(span.start, span.end),
      span.quote,
      `${where}: quote does not match the request at ${span.start}-${span.end}`
    );
  }
}

test("the corpus covers ten requests with varied length and quality", () => {
  assert.equal(CORPUS.length, 10);
  assert.equal(new Set(CORPUS.map((item) => item.request)).size, 10);
});

for (const item of CORPUS) {
  test(`corpus: ${item.label}`, async () => {
    const result = await runAnalysis(item.request);

    assert.equal(result.status, item.status);
    assert.equal(result.originalRequest, item.request);
    if (item.title !== undefined) assert.equal(result.brief.title, item.title);

    for (const [title, classification] of Object.entries(item.requirements)) {
      const requirement = result.requirements.find((entry) => entry.title === title);
      assert.ok(requirement, `expected a requirement titled "${title}"`);
      assert.equal(
        requirement.classification,
        classification,
        `"${title}" should be ${classification}`
      );
    }

    assert.deepEqual(
      result.ambiguities.map((entry) => entry.term),
      item.ambiguities
    );

    for (const requirement of result.requirements) {
      assertQuotesExist(item.request, requirement.evidence, requirement.title);
    }
    for (const ambiguity of result.ambiguities) {
      assertQuotesExist(item.request, [ambiguity.evidence], ambiguity.term);
    }
    for (const question of result.questions) {
      assertQuotesExist(item.request, question.evidence, question.question);
    }
    for (const checklist of result.checklist) {
      assertQuotesExist(item.request, checklist.evidence, checklist.title);
    }
  });
}
