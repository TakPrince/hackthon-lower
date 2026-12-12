import { createId } from "./utils";
import type {
  AnalysisResult,
  Brief,
  BriefDraft,
  Classification,
  DeliverableItem,
  DraftQuestion,
  FieldStatus,
  Priority,
  Requirement,
} from "./types";

/** The brief fields shown in the editor, in display order. */
export const BRIEF_FIELDS: Array<{
  key: Exclude<keyof Brief, "title">;
  label: string;
}> = [
  { key: "projectOverview", label: "Project overview" },
  { key: "objectives", label: "Objectives" },
  { key: "confirmedDeliverables", label: "Confirmed deliverables" },
  { key: "confirmedRequirements", label: "Confirmed requirements" },
  { key: "technicalConstraints", label: "Technical constraints" },
  { key: "timelineAndResponsibilities", label: "Timeline and responsibilities" },
  { key: "scopeOfWork", label: "Scope of work" },
  { key: "unresolvedRequirements", label: "Unresolved requirements" },
];

const UNCONFIRMED_PREFIXES = ["to be confirmed", "to be determined", "tbd"];

function isUnconfirmedValue(raw: string): boolean {
  const normalized = (raw ?? "").trim().toLowerCase();
  if (normalized.length === 0) return true;
  return UNCONFIRMED_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

/** A field is confirmed once it no longer reads "To be confirmed". */
export function fieldStatus(raw: string): FieldStatus {
  return isUnconfirmedValue(raw) ? "unconfirmed" : "confirmed";
}

const DELIVERABLE_KINDS = new Set(["project_type", "pages", "feature"]);

function seedDeliverables(result: AnalysisResult): DeliverableItem[] {
  const confirmed = result.requirements.filter(
    (requirement) => requirement.classification === "Confirmed"
  );

  const scoped = confirmed.filter((requirement) =>
    DELIVERABLE_KINDS.has(requirement.kind)
  );
  const seeds = scoped.length > 0 ? scoped : confirmed;

  return seeds.map((requirement) => ({
    id: `deliverable_${requirement.id}`,
    label: requirement.title,
    detail: requirement.description,
    checked: false,
    origin: "generated" as const,
  }));
}

export function toDraft(result: AnalysisResult): BriefDraft {
  return {
    brief: { ...result.brief },
    requirements: result.requirements.map((requirement) => ({
      ...requirement,
      evidence: requirement.evidence.map((item) => ({ ...item })),
      impactAreas: [...requirement.impactAreas],
    })),
    questions: result.questions.map((question) => ({
      ...question,
      impactAreas: [...question.impactAreas],
      relatedRequirementIds: [...question.relatedRequirementIds],
      evidence: question.evidence.map((item) => ({ ...item })),
      resolved: false,
    })),
    deliverables: seedDeliverables(result),
    updatedAt: new Date().toISOString(),
  };
}

function withUpdate(draft: BriefDraft): BriefDraft {
  return { ...draft, updatedAt: new Date().toISOString() };
}

function patchById<T extends { id: string }>(
  items: T[],
  id: string,
  patch: Partial<T>
): T[] {
  return items.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

function withoutId<T extends { id: string }>(items: T[], id: string): T[] {
  return items.filter((item) => item.id !== id);
}

export function setBriefField(
  draft: BriefDraft,
  key: keyof Brief,
  value: string
): BriefDraft {
  return withUpdate({ ...draft, brief: { ...draft.brief, [key]: value } });
}

export function setRequirement(
  draft: BriefDraft,
  id: string,
  patch: Partial<
    Pick<
      Requirement,
      "title" | "description" | "classification" | "clarificationNeeded"
    >
  >
): BriefDraft {
  return withUpdate({
    ...draft,
    requirements: patchById<Requirement>(draft.requirements, id, patch),
  });
}

export function setQuestion(
  draft: BriefDraft,
  id: string,
  patch: Partial<Pick<DraftQuestion, "question" | "resolved" | "priority" | "answer">>
): BriefDraft {
  return withUpdate({
    ...draft,
    questions: patchById<DraftQuestion>(draft.questions, id, patch),
  });
}

export function addQuestion(
  draft: BriefDraft,
  question: string,
  priority: Priority = "medium"
): BriefDraft {
  const trimmed = question.trim();
  if (trimmed.length === 0) return draft;

  const next: DraftQuestion = {
    id: createId("question"),
    question: trimmed,
    priority,
    rationale: "Added during review.",
    impactAreas: [],
    relatedRequirementIds: [],
    evidence: [],
    resolved: false,
  };

  return withUpdate({ ...draft, questions: [...draft.questions, next] });
}

export function removeQuestion(draft: BriefDraft, id: string): BriefDraft {
  return withUpdate({ ...draft, questions: withoutId(draft.questions, id) });
}

export function toggleDeliverable(draft: BriefDraft, id: string): BriefDraft {
  return withUpdate({
    ...draft,
    deliverables: draft.deliverables.map((item) =>
      item.id === id ? { ...item, checked: !item.checked } : item
    ),
  });
}

export function addDeliverable(draft: BriefDraft, label: string): BriefDraft {
  const trimmed = label.trim();
  if (trimmed.length === 0) return draft;

  return withUpdate({
    ...draft,
    deliverables: [
      ...draft.deliverables,
      {
        id: createId("deliverable"),
        label: trimmed,
        detail: "Added during review.",
        checked: false,
        origin: "custom",
      },
    ],
  });
}

export function removeDeliverable(draft: BriefDraft, id: string): BriefDraft {
  return withUpdate({
    ...draft,
    deliverables: withoutId(draft.deliverables, id),
  });
}

export interface Readiness {
  percent: number;
  confirmedFields: number;
  totalFields: number;
  confirmedRequirements: number;
  totalRequirements: number;
  resolvedQuestions: number;
  totalQuestions: number;
}

/**
 * Brief readiness blends three things a reviewer actually controls: brief
 * fields that are no longer "To be confirmed", requirements classified as
 * Confirmed, and clarifying questions marked answered.
 */
export function calculateReadiness(draft: BriefDraft): Readiness {
  const totalFields = BRIEF_FIELDS.length;
  const confirmedFields = BRIEF_FIELDS.filter(
    (field) => fieldStatus(draft.brief[field.key]) === "confirmed"
  ).length;

  const totalRequirements = draft.requirements.length;
  const confirmedRequirements = draft.requirements.filter(
    (requirement) => requirement.classification === "Confirmed"
  ).length;

  const totalQuestions = draft.questions.length;
  const resolvedQuestions = draft.questions.filter(
    (question) => question.resolved
  ).length;

  const total = totalFields + totalRequirements + totalQuestions;
  const done = confirmedFields + confirmedRequirements + resolvedQuestions;

  return {
    percent: total === 0 ? 0 : Math.round((done / total) * 100),
    confirmedFields,
    totalFields,
    confirmedRequirements,
    totalRequirements,
    resolvedQuestions,
    totalQuestions,
  };
}

/** True when the draft differs from what the analyzer generated. */
export function isDraftEdited(
  draft: BriefDraft,
  result: AnalysisResult
): boolean {
  const base = toDraft(result);
  return (
    JSON.stringify({ ...draft, updatedAt: "" }) !==
    JSON.stringify({ ...base, updatedAt: "" })
  );
}

export const CLASSIFICATIONS: Classification[] = [
  "Confirmed",
  "Unclear",
  "Missing",
];
