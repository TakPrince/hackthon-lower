import type {
  AnalysisResult,
  Brief,
  BriefDraft,
  Classification,
  DeliverableItem,
  DraftQuestion,
  DraftRequirement,
  FieldStatus,
  Priority,
} from "./types";

/** The brief fields shown in the editor, in display order. */
export const BRIEF_FIELDS: Array<{
  key: Exclude<keyof Brief, "title">;
  label: string;
  impactArea: string;
}> = [
  { key: "projectOverview", label: "Project overview", impactArea: "scope" },
  { key: "objectives", label: "Objectives", impactArea: "scope" },
  {
    key: "confirmedDeliverables",
    label: "Confirmed deliverables",
    impactArea: "scope",
  },
  {
    key: "confirmedRequirements",
    label: "Confirmed requirements",
    impactArea: "implementation",
  },
  {
    key: "technicalConstraints",
    label: "Technical constraints",
    impactArea: "implementation",
  },
  {
    key: "timelineAndResponsibilities",
    label: "Timeline and responsibilities",
    impactArea: "timeline",
  },
  { key: "scopeOfWork", label: "Scope of work", impactArea: "scope" },
  {
    key: "unresolvedRequirements",
    label: "Unresolved requirements",
    impactArea: "scope",
  },
];

const UNCONFIRMED_PREFIXES = ["to be confirmed", "to be determined", "tbd"];

export function isUnconfirmedValue(raw: string): boolean {
  const normalized = (raw ?? "").trim().toLowerCase();
  if (normalized.length === 0) return true;
  return UNCONFIRMED_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

export function fieldStatus(raw: string): FieldStatus {
  return isUnconfirmedValue(raw) ? "unconfirmed" : "confirmed";
}

export function createDraftId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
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
      id: requirement.id,
      kind: requirement.kind,
      classification: requirement.classification,
      title: requirement.title,
      description: requirement.description,
      evidence: requirement.evidence.map((item) => ({ ...item })),
      clarificationNeeded: requirement.clarificationNeeded,
      impactAreas: [...requirement.impactAreas],
    })),
    questions: result.questions.map((question) => ({
      id: question.id,
      question: question.question,
      priority: question.priority,
      rationale: question.rationale,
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
      DraftRequirement,
      "title" | "description" | "classification" | "clarificationNeeded"
    >
  >
): BriefDraft {
  return withUpdate({
    ...draft,
    requirements: draft.requirements.map((requirement) =>
      requirement.id === id ? { ...requirement, ...patch } : requirement
    ),
  });
}

export function setQuestion(
  draft: BriefDraft,
  id: string,
  patch: Partial<Pick<DraftQuestion, "question" | "resolved" | "priority">>
): BriefDraft {
  return withUpdate({
    ...draft,
    questions: draft.questions.map((question) =>
      question.id === id ? { ...question, ...patch } : question
    ),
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
    id: createDraftId("question"),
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
  return withUpdate({
    ...draft,
    questions: draft.questions.filter((question) => question.id !== id),
  });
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
        id: createDraftId("deliverable"),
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
    deliverables: draft.deliverables.filter((item) => item.id !== id),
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
