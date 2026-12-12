import test from "node:test";
import assert from "node:assert/strict";

import { runAnalysis } from "../src/lib/analysis";
import { setBriefField, toDraft } from "../src/lib/draft";
import { parseStoredProjects } from "../src/lib/storage";
import {
  MAX_VERSIONS,
  approveVersion,
  createVersion,
  diffDrafts,
  isVersion,
  restoreVersion,
} from "../src/lib/versions";
import type { SavedProject } from "../src/lib/types";

async function project(): Promise<SavedProject> {
  const result = await runAnalysis("Build a modern website quickly.");
  return {
    id: "project_1",
    createdAt: "2026-12-12T10:00:00.000Z",
    updatedAt: "2026-12-12T10:00:00.000Z",
    originalRequest: result.originalRequest,
    status: result.status,
    title: result.brief.title,
    result,
    draft: toDraft(result),
  };
}

test("a version is a snapshot: later edits do not change it", async () => {
  const saved = await project();
  const withVersion = createVersion(saved, "First pass");
  const version = withVersion.versions?.[0];
  assert.ok(version);
  assert.equal(version.label, "First pass");
  assert.equal(version.approved, false);

  const edited = setBriefField(withVersion.draft, "objectives", "Ship in March");
  assert.notEqual(version.draft.brief.objectives, edited.brief.objectives);
  assert.ok(isVersion(version));
});

test("approval is exclusive and restore brings back the snapshot", async () => {
  let saved = createVersion(await project(), "One");
  saved = createVersion(saved, "Two");
  const versions = saved.versions ?? [];
  assert.equal(versions.length, 2);

  const approved = approveVersion(saved, versions[1].id);
  assert.equal(approved.versions?.[0].approved, false);
  assert.equal(approved.versions?.[1].approved, true);

  const edited = setBriefField(approved.draft, "objectives", "Changed");
  const withEdit = { ...approved, draft: edited };
  const restored = restoreVersion(withEdit, versions[1].id);
  assert.notEqual(restored.draft.brief.objectives, "Changed");
  assert.equal(restoreVersion(restored, "unknown"), restored);
});

test("diff shows removed requirements and checked deliverables", async () => {
  const result = await runAnalysis(
    "Build a 5-page website with a contact form. Finish by 20 December 2026."
  );
  const before = toDraft(result);
  const after = {
    ...before,
    requirements: before.requirements.slice(1),
    deliverables: before.deliverables.map((item, index) =>
      index === 0 ? { ...item, checked: true } : item
    ),
  };

  const changes = diffDrafts(before, after);
  assert.ok(
    changes.some((item) =>
      item.label.startsWith("Removed requirement:")
    )
  );
  assert.ok(
    changes.some((item) => item.label.startsWith("Deliverable:"))
  );
});

test("diff lists changed fields and versions survive storage parsing", async () => {
  const saved = createVersion(await project());
  const snapshot = (saved.versions ?? [])[0];
  const changed = setBriefField(saved.draft, "technicalConstraints", "Use Next.js");

  const changes = diffDrafts(snapshot.draft, changed);
  assert.ok(changes.some((item) => item.label === "Technical constraints"));
  assert.equal(diffDrafts(snapshot.draft, snapshot.draft).length, 0);

  const raw = JSON.stringify([saved]);
  const parsed = parseStoredProjects(raw, null);
  assert.equal(parsed[0].versions?.length, 1);
  assert.equal(parsed[0].versions?.[0].id, snapshot.id);

  const many = Array.from({ length: MAX_VERSIONS + 3 }, (_, index) => ({
    ...snapshot,
    id: `v${index}`,
  }));
  const capped = parseStoredProjects(JSON.stringify([{ ...saved, versions: many }]), null);
  assert.equal(capped[0].versions?.length, MAX_VERSIONS);
});
