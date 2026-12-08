import { toDraft } from "./draft";
import type { AnalysisResult, BriefDraft, SavedProject } from "./types";

const STORAGE_KEY = "briefready_projects_v2";
const LEGACY_STORAGE_KEY = "briefready_projects_v1";
const LAST_REQUEST_KEY = "briefready_last_request";
const MAX_PROJECTS = 20;

function isBrowser() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function createId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `project_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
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

function normaliseDraft(value: unknown, result: AnalysisResult): BriefDraft {
  if (value && typeof value === "object") {
    const candidate = value as Partial<BriefDraft>;
    if (
      candidate.brief &&
      typeof candidate.brief === "object" &&
      Array.isArray(candidate.requirements) &&
      Array.isArray(candidate.questions) &&
      Array.isArray(candidate.deliverables)
    ) {
      return {
        brief: candidate.brief,
        requirements: candidate.requirements,
        questions: candidate.questions.map((question) => ({
          ...question,
          resolved: Boolean(question.resolved),
        })),
        deliverables: candidate.deliverables,
        updatedAt:
          typeof candidate.updatedAt === "string"
            ? candidate.updatedAt
            : new Date().toISOString(),
      };
    }
  }

  return toDraft(result);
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

  const rawV2 = window.localStorage.getItem(STORAGE_KEY);
  const rawV1 = window.localStorage.getItem(LEGACY_STORAGE_KEY);
  const projects = parseStoredProjects(rawV2, rawV1);

  // Write the migrated records back once so v1 data is upgraded in place.
  if (!rawV2 && rawV1 && projects.length > 0) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  }

  return projects;
}

function writeProjects(projects: SavedProject[]): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(projects.slice(0, MAX_PROJECTS))
  );
}

export function getProject(id: string): SavedProject | null {
  return listProjects().find((project) => project.id === id) ?? null;
}

export function getLastProject(): SavedProject | null {
  return listProjects()[0] ?? null;
}

export function getLastRequest(): string {
  if (!isBrowser()) return "";
  return window.localStorage.getItem(LAST_REQUEST_KEY) ?? "";
}

export function saveLastRequest(request: string): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(LAST_REQUEST_KEY, request);
}

export function saveProject(result: AnalysisResult): SavedProject {
  const projects = listProjects();
  const normalized = result.originalRequest.trim().toLowerCase();
  const existing = projects.find(
    (project) => project.originalRequest.trim().toLowerCase() === normalized
  );

  const draft = existing ? existing.draft : toDraft(result);
  const now = new Date().toISOString();

  const project: SavedProject = {
    id: existing?.id ?? createId(),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    originalRequest: result.originalRequest,
    status: result.status,
    title: draft.brief.title?.trim() || result.brief.title || "Untitled analysis",
    result,
    draft,
  };

  writeProjects([project, ...projects.filter((item) => item.id !== project.id)]);
  saveLastRequest(result.originalRequest);

  return project;
}

export function updateProjectDraft(id: string, draft: BriefDraft): void {
  if (!isBrowser()) return;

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
}

export function deleteProject(id: string): void {
  if (!isBrowser()) return;
  writeProjects(listProjects().filter((project) => project.id !== id));
}

export function clearProjects(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(STORAGE_KEY);
  window.localStorage.removeItem(LEGACY_STORAGE_KEY);
}
