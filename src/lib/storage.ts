import type { AnalysisResult, SavedProject } from "./types";

const STORAGE_KEY = "briefready_projects_v1";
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

function parseProjects(raw: string | null): SavedProject[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedProject =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.originalRequest === "string" &&
        item.result &&
        typeof item.result === "object"
    );
  } catch {
    return [];
  }
}

export function listProjects(): SavedProject[] {
  if (!isBrowser()) return [];
  return parseProjects(window.localStorage.getItem(STORAGE_KEY));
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
  const existingIndex = projects.findIndex(
    (project) => project.originalRequest.trim().toLowerCase() === normalized
  );

  const project: SavedProject = {
    id: existingIndex >= 0 ? projects[existingIndex].id : createId(),
    createdAt: new Date().toISOString(),
    originalRequest: result.originalRequest,
    status: result.status,
    title: result.brief.title || "Untitled analysis",
    result,
  };

  const next =
    existingIndex >= 0
      ? [project, ...projects.filter((_, index) => index !== existingIndex)]
      : [project, ...projects];

  const trimmed = next.slice(0, MAX_PROJECTS);
  if (isBrowser()) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    saveLastRequest(result.originalRequest);
  }
  return project;
}

export function deleteProject(id: string): void {
  if (!isBrowser()) return;
  const next = listProjects().filter((project) => project.id !== id);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export function clearProjects(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(STORAGE_KEY);
}
