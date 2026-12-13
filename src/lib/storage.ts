import { MAX_RESPONSES } from "./constants";
import { toDraft } from "./draft";
import { createId } from "./utils";
import type {
  AnalysisResult,
  Brief,
  BriefDraft,
  BriefVersion,
  ClientResponse,
  DeliverableItem,
  DraftQuestion,
  SavedProject,
} from "./types";
import { MAX_VERSIONS, isVersion } from "./versions";

const STORAGE_KEY = "briefready_projects_v2";
const LEGACY_STORAGE_KEY = "briefready_projects_v1";
const LAST_REQUEST_KEY = "briefready_last_request";
const MAX_PROJECTS = 20;

/** Lets an already-mounted dashboard refresh after a save on another screen. */
export const PROJECTS_CHANGED_EVENT = "briefready:projects-changed";

function notifyProjectsChanged(): void {
  if (!isBrowser()) return;
  window.dispatchEvent(new Event(PROJECTS_CHANGED_EVENT));
}

const BRIEF_KEYS: Array<keyof Brief> = [
  "title",
  "projectOverview",
  "objectives",
  "confirmedDeliverables",
  "confirmedRequirements",
  "technicalConstraints",
  "timelineAndResponsibilities",
  "scopeOfWork",
  "unresolvedRequirements",
];

function isBrowser() {
  if (typeof window === "undefined") return false;
  try {
    return Boolean(window.localStorage);
  } catch {
    return false;
  }
}

function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

// shortcut: storage can be full or blocked, in which case the brief still works
// in memory; add a persistence fallback if this becomes a support issue.
function writeStored(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* analysis and editing must not fail because history could not be written */
  }
}

function parseList(raw: string | null): unknown[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function isResult(value: unknown): value is AnalysisResult {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    typeof (value as AnalysisResult).originalRequest === "string" &&
    Boolean((value as AnalysisResult).brief) &&
    Array.isArray((value as AnalysisResult).requirements)
  );
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function isRequirementItem(value: unknown): boolean {
  const item = asRecord(value);
  return (
    typeof item.id === "string" &&
    typeof item.title === "string" &&
    typeof item.description === "string" &&
    typeof item.classification === "string" &&
    Array.isArray(item.evidence)
  );
}

function isQuestionItem(value: unknown): boolean {
  const item = asRecord(value);
  return (
    typeof item.id === "string" &&
    typeof item.question === "string" &&
    typeof item.priority === "string"
  );
}

function isDeliverableItem(value: unknown): boolean {
  const item = asRecord(value);
  return (
    typeof item.id === "string" &&
    typeof item.label === "string" &&
    typeof item.checked === "boolean"
  );
}

function isClientResponse(value: unknown): value is ClientResponse {
  const item = asRecord(value);
  return (
    typeof item.id === "string" &&
    typeof item.receivedAt === "string" &&
    Array.isArray(item.answers) &&
    item.answers.every(
      (a) =>
        typeof a === "object" &&
        a !== null &&
        typeof (a as Record<string, unknown>).question === "string" &&
        typeof (a as Record<string, unknown>).answer === "string"
    )
  );
}

function isDraft(value: unknown): value is BriefDraft {
  const draft = asRecord(value);
  return (
    Boolean(draft.brief) &&
    typeof draft.brief === "object" &&
    Array.isArray(draft.requirements) &&
    draft.requirements.every(isRequirementItem) &&
    Array.isArray(draft.questions) &&
    draft.questions.every(isQuestionItem) &&
    Array.isArray(draft.deliverables) &&
    draft.deliverables.every(isDeliverableItem)
  );
}

function normaliseDraft(value: unknown, result: AnalysisResult): BriefDraft {
  if (!isDraft(value)) return toDraft(result);

  const rawBrief = value.brief as unknown as Record<string, unknown>;
  const brief = Object.fromEntries(
    BRIEF_KEYS.map((key) => [
      key,
      typeof rawBrief[key] === "string" ? rawBrief[key] : "",
    ])
  ) as unknown as Brief;

  return {
    brief,
    requirements: value.requirements,
    questions: value.questions.map((question: DraftQuestion) => ({
      ...question,
      resolved: Boolean(question.resolved),
    })),
    deliverables: value.deliverables as DeliverableItem[],
    updatedAt:
      typeof value.updatedAt === "string"
        ? value.updatedAt
        : new Date().toISOString(),
  };
}

function toSavedProject(
  item: unknown,
  { legacy }: { legacy: boolean }
): SavedProject | null {
  if (!item || typeof item !== "object") return null;
  const record = item as Record<string, unknown>;

  if (typeof record.id !== "string" || !isResult(record.result)) return null;

  const result = record.result;
  const createdAt =
    typeof record.createdAt === "string"
      ? record.createdAt
      : new Date().toISOString();

  return {
    id: record.id,
    createdAt,
    updatedAt:
      typeof record.updatedAt === "string" ? record.updatedAt : createdAt,
    originalRequest:
      typeof record.originalRequest === "string"
        ? record.originalRequest
        : result.originalRequest,
    status: result.status,
    // Legacy records have no draft; derive one so old history keeps working.
    draft: legacy ? toDraft(result) : normaliseDraft(record.draft, result),
    title:
      typeof record.title === "string" && record.title.trim().length > 0
        ? record.title
        : result.brief.title || "Untitled analysis",
    result,
    analysisSource:
      record.analysisSource === "model" || record.analysisSource === "rules"
        ? record.analysisSource
        : undefined,
    versions: Array.isArray(record.versions)
      ? record.versions.filter(isVersion).slice(0, MAX_VERSIONS)
      : [],
    responses: Array.isArray(record.responses)
      ? record.responses.filter(isClientResponse).slice(0, MAX_RESPONSES)
      : [],
  };
}

/**
 * Pure parser used by `listProjects` and by the migration test. Reads the v2
 * shape, and falls back to v1 records (which have no draft) by deriving one.
 */
export function parseStoredProjects(
  v2Raw: string | null,
  v1Raw: string | null
): SavedProject[] {
  const current = parseList(v2Raw)
    .map((item) => toSavedProject(item, { legacy: false }))
    .filter((project): project is SavedProject => project !== null);

  if (current.length > 0) return current.slice(0, MAX_PROJECTS);

  return parseList(v1Raw)
    .map((item) => toSavedProject(item, { legacy: true }))
    .filter((project): project is SavedProject => project !== null)
    .slice(0, MAX_PROJECTS);
}

export function listProjects(): SavedProject[] {
  if (!isBrowser()) return [];

  const rawV2 = readStored(STORAGE_KEY);
  const rawV1 = readStored(LEGACY_STORAGE_KEY);
  const projects = parseStoredProjects(rawV2, rawV1);

  // Write the migrated records back once so v1 data is upgraded in place.
  if (!rawV2 && rawV1 && projects.length > 0) {
    writeStored(STORAGE_KEY, JSON.stringify(projects));
  }

  return projects;
}

function writeProjects(projects: SavedProject[]): void {
  writeStored(STORAGE_KEY, JSON.stringify(projects.slice(0, MAX_PROJECTS)));
}

export function getProject(id: string): SavedProject | null {
  return listProjects().find((project) => project.id === id) ?? null;
}

export function getLastRequest(): string {
  if (!isBrowser()) return "";
  return readStored(LAST_REQUEST_KEY) ?? "";
}

export function saveProject(
  result: AnalysisResult,
  source?: "model" | "rules"
): SavedProject {
  const projects = listProjects();
  const normalized = result.originalRequest.trim().toLowerCase();
  const existing = projects.find(
    (project) => project.originalRequest.trim().toLowerCase() === normalized
  );

  // Re-analysing the same request keeps the user's edits.
  const draft = existing ? existing.draft : toDraft(result);
  const now = new Date().toISOString();

  const project: SavedProject = {
    id: existing?.id ?? createId("project"),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    originalRequest: result.originalRequest,
    status: result.status,
    title: draft.brief.title?.trim() || result.brief.title || "Untitled analysis",
    result,
    draft,
    analysisSource: source,
    versions: existing?.versions ?? [],
  };

  writeProjects([project, ...projects.filter((item) => item.id !== project.id)]);
  writeStored(LAST_REQUEST_KEY, result.originalRequest);
  notifyProjectsChanged();

  return project;
}

export function updateProjectDraft(id: string, draft: BriefDraft): void {
  const projects = listProjects();
  const index = projects.findIndex((project) => project.id === id);
  if (index < 0) return;

  const existing = projects[index];
  const updated: SavedProject = {
    ...existing,
    draft,
    updatedAt: draft.updatedAt,
    title: draft.brief.title?.trim() || existing.result.brief.title || "Untitled analysis",
  };

  const next = [...projects];
  next[index] = updated;
  writeProjects(next);
  notifyProjectsChanged();
}

export function updateProjectVersions(
  id: string,
  versions: BriefVersion[]
): void {
  const projects = listProjects();
  const index = projects.findIndex((project) => project.id === id);
  if (index < 0) return;

  const next = [...projects];
  next[index] = { ...next[index], versions, updatedAt: new Date().toISOString() };
  writeProjects(next);
  notifyProjectsChanged();
}

export function updateProjectResponses(
  id: string,
  responses: ClientResponse[]
): void {
  const projects = listProjects();
  const index = projects.findIndex((project) => project.id === id);
  if (index < 0) return;

  const next = [...projects];
  next[index] = {
    ...next[index],
    responses,
    updatedAt: new Date().toISOString(),
  };
  writeProjects(next);
  notifyProjectsChanged();
}

export function deleteProject(id: string): void {
  writeProjects(listProjects().filter((project) => project.id !== id));
  notifyProjectsChanged();
}
