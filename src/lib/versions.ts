import { createId, truncate } from "./utils";
import { BRIEF_FIELDS } from "./draft";
import type { BriefDraft, BriefVersion, SavedProject } from "./types";

export const MAX_VERSIONS = 12;

type RecordValue = Record<string, unknown>;

function asRecord(value: unknown): RecordValue {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as RecordValue)
    : {};
}

function isPlainDraft(value: unknown): boolean {
  const draft = asRecord(value);
  return (
    Boolean(draft.brief) &&
    typeof draft.brief === "object" &&
    Array.isArray(draft.requirements) &&
    Array.isArray(draft.questions) &&
    Array.isArray(draft.deliverables)
  );
}

export function isVersion(value: unknown): value is BriefVersion {
  const version = asRecord(value);
  return (
    typeof version.id === "string" &&
    typeof version.label === "string" &&
    typeof version.createdAt === "string" &&
    typeof version.approved === "boolean" &&
    isPlainDraft(version.draft)
  );
}

function copyDraft(draft: BriefDraft): BriefDraft {
  return JSON.parse(JSON.stringify(draft)) as BriefDraft;
}

export function createVersion(
  project: SavedProject,
  label = "Saved version"
): SavedProject {
  const version: BriefVersion = {
    id: createId("version"),
    label,
    createdAt: new Date().toISOString(),
    draft: copyDraft(project.draft),
    approved: false,
  };
  return {
    ...project,
    versions: [version, ...(project.versions ?? [])].slice(0, MAX_VERSIONS),
  };
}

export function approveVersion(
  project: SavedProject,
  versionId: string
): SavedProject {
  return {
    ...project,
    versions: (project.versions ?? []).map((version) => ({
      ...version,
      approved: version.id === versionId,
    })),
  };
}

export function restoreVersion(
  project: SavedProject,
  versionId: string
): SavedProject {
  const version = (project.versions ?? []).find((item) => item.id === versionId);
  if (!version) return project;
  return { ...project, draft: copyDraft(version.draft) };
}

export interface DraftChange {
  label: string;
  before: string;
  after: string;
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** Field-level changes between two drafts, in display order. */
export function diffDrafts(before: BriefDraft, after: BriefDraft): DraftChange[] {
  const changes: DraftChange[] = [];
  const add = (label: string, oldValue: string, newValue: string) => {
    if (oldValue === newValue) return;
    changes.push({
      label,
      before: truncate(oldValue || "—", 160),
      after: truncate(newValue || "—", 160),
    });
  };

  add("Brief title", text(before.brief.title), text(after.brief.title));
  for (const field of BRIEF_FIELDS) {
    add(field.label, text(before.brief[field.key]), text(after.brief[field.key]));
  }

  const oldRequirements = new Map(
    before.requirements.map((requirement) => [requirement.id, requirement])
  );
  for (const requirement of after.requirements) {
    const old = oldRequirements.get(requirement.id);
    if (!old) {
      add(`Added requirement: ${requirement.title}`, "", requirement.title);
      continue;
    }
    add(`${requirement.title} — status`, old.classification, requirement.classification);
    add(`${requirement.title} — wording`, old.description, requirement.description);
  }

  const newRequirementIds = new Set(
    after.requirements.map((requirement) => requirement.id)
  );
  for (const requirement of before.requirements) {
    if (!newRequirementIds.has(requirement.id)) {
      add(`Removed requirement: ${requirement.title}`, requirement.title, "");
    }
  }

  const oldDeliverables = new Map(
    before.deliverables.map((item) => [item.id, item])
  );
  for (const item of after.deliverables) {
    const old = oldDeliverables.get(item.id);
    if (!old) {
      add(`Added deliverable: ${item.label}`, "", item.label);
      continue;
    }
    add(`Deliverable: ${item.label}`, String(old.checked), String(item.checked));
  }

  const oldQuestions = new Map(
    before.questions.map((question) => [question.id, question])
  );
  for (const question of after.questions) {
    const old = oldQuestions.get(question.id);
    if (!old) continue;
    add(`Answer: ${truncate(question.question, 70)}`, String(old.resolved), String(question.resolved));
    if (question.answer) {
      add(`Client answer: ${truncate(question.question, 70)}`, "—", question.answer);
    }
  }

  return changes.slice(0, 30);
}
