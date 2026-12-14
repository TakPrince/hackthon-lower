export type Classification = "Confirmed" | "Unclear" | "Missing";

export type Priority = "high" | "medium" | "low";

export type ChecklistStatus = "complete" | "needs_confirmation" | "missing";

export type AnalysisStatus = "success" | "insufficient_information";

export interface Evidence {
  quote: string;
  start: number;
  end: number;
}

export interface Requirement {
  id: string;
  kind: string;
  classification: Classification;
  title: string;
  description: string;
  evidence: Evidence[];
  clarificationNeeded: string | null;
  impactAreas: string[];
}

export interface Ambiguity {
  id: string;
  term: string;
  evidence: Evidence;
  explanation: string;
  clarificationNeeded: string;
}

export interface Brief {
  title: string;
  projectOverview: string;
  objectives: string;
  confirmedDeliverables: string;
  confirmedRequirements: string;
  technicalConstraints: string;
  timelineAndResponsibilities: string;
  scopeOfWork: string;
  unresolvedRequirements: string;
}

export interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  status: ChecklistStatus;
  classification: Classification;
  evidence: Evidence[];
}

export interface Question {
  id: string;
  question: string;
  priority: Priority;
  rationale: string;
  impactAreas: string[];
  relatedRequirementIds: string[];
  evidence: Evidence[];
}

export interface AnalysisResult {
  status: AnalysisStatus;
  originalRequest: string;
  requirements: Requirement[];
  ambiguities: Ambiguity[];
  brief: Brief;
  checklist: ChecklistItem[];
  questions: Question[];
}

/** A brief field is confirmed once it no longer reads "To be confirmed". */
export type FieldStatus = "confirmed" | "unconfirmed";

export interface DraftQuestion {
  id: string;
  question: string;
  priority: Priority;
  rationale: string;
  impactAreas: string[];
  relatedRequirementIds: string[];
  evidence: Evidence[];
  /** Set when the user has the answer, so it stops blocking the brief. */
  resolved: boolean;
  /** Filled when the client answers through the shared question link. */
  answer?: string;
}

export interface DeliverableItem {
  id: string;
  label: string;
  detail: string;
  checked: boolean;
  origin: "generated" | "custom";
}

/**
 * The user's editable working copy. The generated `AnalysisResult` is never
 * mutated, so "Reset to generated" always restores the original output.
 */
export interface BriefDraft {
  brief: Brief;
  requirements: Requirement[];
  questions: DraftQuestion[];
  deliverables: DeliverableItem[];
  updatedAt: string;
}

/** One delivered client reply, kept on the project for the freelancer. */
export interface ClientResponse {
  id: string;
  receivedAt: string;
  answers: Array<{ question: string; answer: string }>;
  /** Optional free text the client added alongside the answers. */
  note?: string;
}

/** A saved snapshot of an editable brief, with whether the client approved it. */
export interface BriefVersion {
  id: string;
  label: string;
  createdAt: string;
  draft: BriefDraft;
  approved: boolean;
}

export interface SavedProject {
  id: string;
  createdAt: string;
  updatedAt: string;
  originalRequest: string;
  status: AnalysisStatus;
  title: string;
  result: AnalysisResult;
  draft: BriefDraft;
  analysisSource?: "model" | "rules";
  versions?: BriefVersion[];
  responses?: ClientResponse[];
}

export interface ApiError {
  code: string;
  message: string;
  retryable: boolean;
}

export type ApiResponse =
  | { ok: true; result: AnalysisResult; source?: "model" | "rules" }
  | { ok: false; error: ApiError };
