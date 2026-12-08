import test from "node:test";
import assert from "node:assert/strict";

import { runAnalysis } from "../src/lib/analysis";
import { setBriefField, toDraft } from "../src/lib/draft";
import {
  listProjects,
  parseStoredProjects,
  saveProject,
  updateProjectDraft,
} from "../src/lib/storage";

const REQUEST = "Build a modern website quickly.";

/** Runs `fn` with a localStorage that throws, as in private mode or when full. */
function withThrowingStorage(run: () => void) {
  type StubWindow = {
    localStorage: Storage;
    dispatchEvent: (event: Event) => boolean;
  };

  const scope = globalThis as unknown as { window?: StubWindow };

  scope.window = {
    dispatchEvent: () => true,
    localStorage: {
      getItem() {
        throw new Error("access denied");
      },
      setItem() {
        throw new Error("quota exceeded");
      },
      removeItem() {
        throw new Error("access denied");
      },
    } as unknown as Storage,
  };

  try {
    run();
  } finally {
    delete scope.window;
  }
}

test("a throwing localStorage never breaks analysis or editing", async () => {
  const result = await runAnalysis(REQUEST);

  withThrowingStorage(() => {
    const project = saveProject(result);
    assert.equal(project.originalRequest, REQUEST);
    assert.equal(project.draft.brief.title, result.brief.title);

    const edited = setBriefField(project.draft, "objectives", "Ship by March.");
    updateProjectDraft(project.id, edited);

    assert.deepEqual(listProjects(), []);
  });
});

test("a corrupt draft falls back to the generated brief instead of crashing", async () => {
  const result = await runAnalysis(REQUEST);
  const base = toDraft(result);

  const corrupt = JSON.stringify([
    {
      id: "corrupt-1",
      createdAt: "2026-12-02T10:00:00.000Z",
      originalRequest: REQUEST,
      status: result.status,
      title: "x",
      result,
      draft: {
        brief: { title: 42, projectOverview: null },
        requirements: [{ id: 1 }],
        questions: [],
        deliverables: [],
      },
    },
  ]);

  const [project] = parseStoredProjects(corrupt, null);
  assert.ok(project);
  assert.equal(project.draft.requirements.length, base.requirements.length);
  assert.equal(project.draft.brief.title, result.brief.title);
});

test("a draft with wrong field types is coerced to strings", async () => {
  const result = await runAnalysis(REQUEST);
  const draft = toDraft(result);

  const partial = JSON.stringify([
    {
      id: "partial-1",
      createdAt: "2026-12-02T10:00:00.000Z",
      originalRequest: REQUEST,
      status: result.status,
      title: "x",
      result,
      draft: {
        ...draft,
        brief: { ...draft.brief, objectives: 99, scopeOfWork: undefined },
      },
    },
  ]);

  const [project] = parseStoredProjects(partial, null);
  assert.equal(project.draft.brief.objectives, "");
  assert.equal(project.draft.brief.scopeOfWork, "");
  assert.equal(project.draft.brief.title, draft.brief.title);
});
