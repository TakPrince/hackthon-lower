import test from "node:test";
import assert from "node:assert/strict";

import { runAnalysis } from "../src/lib/analysis";
import { parseModelResponse } from "../src/lib/model";

const REQUEST = "Build a modern website quickly. Add user roles and finish by 20 December 2026.";

async function base() {
  return runAnalysis(REQUEST);
}

test("model quotes are anchored to the original request with exact offsets", async () => {
  const result = parseModelResponse(
    {
      requirements: [
        {
          title: "User roles",
          kind: "feature",
          classification: "Confirmed",
          description: "Users have roles.",
          quote: "user roles",
          impactAreas: ["scope"],
        },
      ],
      brief: { title: "Website with roles" },
      questions: [],
    },
    REQUEST,
    await base()
  );

  assert.ok(result);
  const requirement = result.requirements[0];
  assert.equal(requirement.classification, "Confirmed");
  const start = REQUEST.indexOf("user roles");
  assert.deepEqual(requirement.evidence, [
    { quote: "user roles", start, end: start + "user roles".length },
  ]);
  assert.equal(
    REQUEST.slice(requirement.evidence[0].start, requirement.evidence[0].end),
    "user roles"
  );
  assert.equal(result.brief.title, "Website with roles");
  assert.equal(result.status, "success");
});

test("a quote that is not in the request is dropped and the claim downgraded", async () => {
  const result = parseModelResponse(
    {
      requirements: [
        {
          title: "Invented feature",
          classification: "Confirmed",
          quote: "AI blockchain module",
        },
        {
          title: "Missing deadline detail",
          classification: "Missing",
          quote: "",
        },
      ],
      questions: [],
    },
    REQUEST,
    await base()
  );

  assert.ok(result);
  assert.equal(result.requirements[0].classification, "Unclear");
  assert.deepEqual(result.requirements[0].evidence, []);
  assert.equal(result.requirements[1].classification, "Missing");
});

test("a quote with different casing still anchors to the exact request slice", async () => {
  const request = "Build a website with User Roles.";
  const result = parseModelResponse(
    {
      requirements: [
        {
          title: "User roles",
          classification: "Confirmed",
          quote: "user roles",
        },
      ],
      questions: [],
    },
    request,
    await runAnalysis(request)
  );

  assert.ok(result);
  assert.equal(result.requirements[0].classification, "Confirmed");
  const evidence = result.requirements[0].evidence[0];
  assert.equal(evidence.quote, "User Roles");
  assert.equal(request.slice(evidence.start, evidence.end), "User Roles");
});

test("rule-engine gaps survive model mode so the missing count matches the report", async () => {
  const request = "Build an e-commerce website.";
  const base = await runAnalysis(request);
  const baseGaps = base.requirements.filter(
    (item) => item.classification === "Missing"
  );
  assert.ok(baseGaps.length > 0);

  const result = parseModelResponse(
    {
      requirements: [
        {
          title: "E-commerce website",
          classification: "Confirmed",
          quote: "e-commerce website",
        },
      ],
      questions: [],
    },
    request,
    base
  );

  assert.ok(result);
  const missing = result.requirements.filter(
    (item) => item.classification === "Missing"
  );
  assert.deepEqual(
    missing.map((item) => item.title),
    baseGaps.map((item) => item.title)
  );
  assert.equal(
    new Set(result.requirements.map((item) => item.id)).size,
    result.requirements.length
  );
  assert.ok(result.brief.unresolvedRequirements.includes("Pages"));
});

test("the unresolved report line is rebuilt from the final model requirements", async () => {
  const request = "Build a modern website quickly.";
  const base = await runAnalysis(request);
  const result = parseModelResponse(
    {
      requirements: [
        { title: "Website", classification: "Confirmed", quote: "website" },
      ],
      questions: [],
    },
    request,
    base
  );

  assert.ok(result);
  const unresolved = result.requirements.filter(
    (item) => item.classification !== "Confirmed"
  );
  assert.ok(unresolved.length > 0);
  for (const item of unresolved) {
    assert.ok(result.brief.unresolvedRequirements.includes(item.title));
  }
  assert.ok(!result.brief.unresolvedRequirements.includes("Modern design"));
});

test("model questions link to model requirements by title and malformed output is rejected", async () => {
  const result = parseModelResponse(
    {
      requirements: [{ title: "User roles", classification: "Unclear", quote: "user roles" }],
      questions: [
        {
          question: "Which roles are needed?",
          priority: "high",
          rationale: "Access control depends on it.",
          relatedRequirements: ["User roles"],
          impactAreas: ["scope"],
        },
      ],
    },
    REQUEST,
    await base()
  );

  assert.ok(result);
  assert.equal(result.questions[0].relatedRequirementIds[0], "req1");
  assert.equal(result.questions[0].priority, "high");
  assert.ok(result.checklist.length > 0);

  assert.equal(parseModelResponse("not json", REQUEST, await base()), null);
  assert.equal(parseModelResponse([], REQUEST, await base()), null);
});

test("rule-based scope conflicts survive the model path with their question", async () => {
  const request =
    "Build a simple e-commerce site with no shopping cart, but customers must be able to buy products with a cart by Friday.";
  const result = parseModelResponse(
    {
      requirements: [
        {
          title: "E-commerce Website",
          kind: "project_type",
          classification: "Confirmed",
          description: "An online store.",
          quote: "e-commerce site",
        },
      ],
      brief: {},
      questions: [],
    },
    request,
    await runAnalysis(request)
  );

  assert.ok(result);
  const conflict = result?.requirements.find((item) =>
    item.title.startsWith("Conflicting scope: Shopping cart")
  );
  assert.equal(conflict?.classification, "Unclear");
  assert.ok(
    result?.questions.some((q) => q.relatedRequirementIds.includes(conflict?.id ?? ""))
  );
});
