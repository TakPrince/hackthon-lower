"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Sparkles, Wand2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AnalysisResults } from "./AnalysisResults";
import {
  answersByQuestionText,
  applyClientAnswers,
  createClientResponse,
  decodeAnswers,
  remapAnswers,
} from "@/lib/clarification";
import { MAX_REQUEST_LENGTH } from "@/lib/constants";
import {
  getLastRequest,
  getProject,
  saveProject,
  updateProjectDraft,
  updateProjectResponses,
  updateProjectVersions,
} from "@/lib/storage";
import { approveVersion, createVersion, restoreVersion } from "@/lib/versions";
import { useHydrated } from "@/lib/use-hydrated";
import type {
  ApiResponse,
  BriefDraft,
  ClientResponse,
  SavedProject,
} from "@/lib/types";

const samples = [
  {
    label: "Vague website",
    value: "Build a modern website quickly.",
  },
  {
    label: "Detailed portfolio",
    value:
      "Build a 5-page portfolio website using Next.js and Tailwind CSS. Include Home, About, Projects, Blog and Contact pages. Complete it by 20 December 2026.",
  },
  {
    label: "E-commerce",
    value:
      "Create an e-commerce website with product search, user login and payment integration. The design should be simple.",
  },
  {
    label: "Too vague",
    value: "Make it better.",
  },
];

function loadInitialState(
  projectId: string | null,
  reply: string | null
): {
  request: string;
  project: SavedProject | null;
  answerNotice: string | null;
} {
  if (typeof window === "undefined") {
    return { request: "", project: null, answerNotice: null };
  }

  const answers = reply ? decodeAnswers(reply) : null;
  if (answers) {
    const saved = getProject(answers.p);
    if (!saved) {
      return {
        request: getLastRequest(),
        project: null,
        answerNotice:
          "That answer link belongs to a project not saved in this browser.",
      };
    }
    if (saved) {
      const map = remapAnswers(answers.a, saved.draft);
      const draft = applyClientAnswers(saved.draft, map);
      updateProjectDraft(saved.id, draft);

      const response = createClientResponse(map, saved.draft, answers.n);
      const responses = [...(saved.responses ?? []), response];
      updateProjectResponses(saved.id, responses);

      const count = Object.keys(answers.a).length;
      return {
        request: saved.originalRequest,
        project: {
          ...saved,
          draft,
          responses,
        },
        answerNotice:
          count === 0 && answers.n
            ? "Client note added to this brief."
            : `${count} client answer${count === 1 ? "" : "s"} applied to this brief.`,
      };
    }
  }

  if (reply) {
    return {
      request: getLastRequest(),
      project: null,
      answerNotice: "That answer link is not valid.",
    };
  }

  if (projectId) {
    const project = getProject(projectId);
    if (project) {
      return { request: project.originalRequest, project, answerNotice: null };
    }
  }

  return { request: getLastRequest(), project: null, answerNotice: null };
}

export function AnalyzeWorkspace() {
  const searchParams = useSearchParams();
  const hydrated = useHydrated();
  const projectId = searchParams.get("project");
  const reply = searchParams.get("reply");

  if (!hydrated) {
    return <WorkspaceSkeleton />;
  }

  return (
    <Workspace
      key={`${projectId ?? "new"}:${reply ?? ""}`}
      projectId={projectId}
      reply={reply}
    />
  );
}

export function WorkspaceSkeleton() {
  return (
    <div
      className="mx-auto flex w-full max-w-3xl flex-col gap-6"
      aria-busy="true"
      aria-label="Loading analysis workspace"
    >
      <div className="h-8 w-64 animate-pulse rounded bg-muted" />
      <div className="h-5 w-full max-w-xl animate-pulse rounded bg-muted" />
      <div className="h-80 animate-pulse rounded-xl border border-border bg-card" />
    </div>
  );
}

function Workspace({
  projectId,
  reply,
}: {
  projectId: string | null;
  reply: string | null;
}) {
  const router = useRouter();
  const [initial] = useState(() => loadInitialState(projectId, reply));
  const [originalRequest, setOriginalRequest] = useState(initial.request);
  const [project, setProject] = useState<SavedProject | null>(initial.project);
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answerNotice, setAnswerNotice] = useState(initial.answerNotice);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const saveTimer = useRef<number | null>(null);
  const pendingDraft = useRef<{ id: string; draft: BriefDraft } | null>(null);
  const projectRef = useRef(project);

  const flushDraft = useCallback(() => {
    if (saveTimer.current !== null) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    const pending = pendingDraft.current;
    if (pending) {
      pendingDraft.current = null;
      updateProjectDraft(pending.id, pending.draft);
    }
  }, []);

  useEffect(() => flushDraft, [flushDraft]);

  useEffect(() => {
    projectRef.current = project;
  }, [project]);

  const currentProjectId = project?.id;

  // Pull client answers from the API into this brief without a reply link.
  useEffect(() => {
    if (!currentProjectId) return;
    const projectId = currentProjectId;
    let active = true;

    const sync = async () => {
      flushDraft();
      try {
        const response = await fetch(
          `/api/answers?projectId=${encodeURIComponent(projectId)}`
        );
        if (!response.ok) return;
        const data = (await response.json()) as {
          ok: boolean;
          responses?: ClientResponse[];
        };
        const current = projectRef.current;
        if (
          !active ||
          !data.ok ||
          !Array.isArray(data.responses) ||
          !current ||
          current.id !== projectId
        ) {
          return;
        }

        const seen = new Set((current.responses ?? []).map((item) => item.id));
        const fresh = data.responses.filter((item) => !seen.has(item.id));
        if (fresh.length === 0) return;

        let draft = current.draft;
        for (const item of fresh) {
          draft = applyClientAnswers(
            draft,
            answersByQuestionText(draft, item.answers)
          );
        }
        const responses = [...(current.responses ?? []), ...fresh];
        updateProjectResponses(projectId, responses);
        updateProjectDraft(projectId, draft);
        setProject({ ...current, draft, responses, updatedAt: draft.updatedAt });
      } catch {
        // Polling retries on the next tick; the brief is left untouched.
      }
    };

    void sync();
    const timer = window.setInterval(sync, 15_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void sync();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [currentProjectId, flushDraft]);

  const handleDraftChange = (next: BriefDraft) => {
    setProject((current) =>
      current
        ? {
            ...current,
            draft: next,
            updatedAt: next.updatedAt,
            title: next.brief.title?.trim() || current.title,
          }
        : current
    );

    if (!project) return;
    pendingDraft.current = { id: project.id, draft: next };
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(flushDraft, 400);
  };

  const focusInput = () => {
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleAnalyze = async () => {
    const request = originalRequest.trim();

    if (request.length === 0) {
      setError("Paste a project request before analyzing.");
      focusInput();
      return;
    }

    setIsLoading(true);
    setError(null);
    setAnswerNotice(null);

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 25_000);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ originalRequest: request }),
        signal: controller.signal,
      });

      const data = (await response.json()) as ApiResponse;

      if (!response.ok || !data.ok) {
        const message =
          data && data.ok === false
            ? data.error.message
            : "Analysis failed. Please try again.";
        throw new Error(message);
      }

      const saved = saveProject(data.result, data.source);
      setProject(saved);
      setIsEditing(false);
      // Make the analysis addressable so a reload reopens the same brief.
      router.replace(`/analyze?project=${saved.id}`, { scroll: false });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") {
        setError("The analysis timed out. Please try again.");
      } else {
        setError(
          caught instanceof Error
            ? caught.message
            : "Analysis failed. Please try again."
        );
      }
    } finally {
      window.clearTimeout(timeout);
      setIsLoading(false);
    }
  };

  const handleClear = () => {
    setOriginalRequest("");
    setProject(null);
    setIsEditing(false);
    setError(null);
    setAnswerNotice(null);
    focusInput();
  };

  const handleReset = () => {
    flushDraft();
    setProject(null);
    setIsEditing(false);
    setOriginalRequest("");
    setError(null);
    setAnswerNotice(null);
    router.replace("/analyze", { scroll: false });
    window.scrollTo({ top: 0, behavior: "smooth" });
    focusInput();
  };

  const handleSample = (value: string) => {
    setOriginalRequest(value);
    setProject(null);
    setIsEditing(false);
    setError(null);
    setAnswerNotice(null);
    focusInput();
  };

  const handleSaveVersion = () => {
    if (!project) return;
    const next = createVersion(project);
    updateProjectVersions(project.id, next.versions ?? []);
    setProject(next);
  };

  const handleApproveVersion = (versionId: string) => {
    if (!project) return;
    const next = approveVersion(project, versionId);
    updateProjectVersions(project.id, next.versions ?? []);
    setProject(next);
  };

  const handleRestoreVersion = (versionId: string) => {
    if (!project) return;
    const next = restoreVersion(project, versionId);
    if (next === project) return;
    updateProjectDraft(project.id, next.draft);
    setProject(next);
  };

  const notice = answerNotice ? (
    <p
      role="status"
      className={
        answerNotice.startsWith("That ")
          ? "m-0 rounded-md border border-unclear/30 bg-unclear-bg px-3 py-2 text-sm text-unclear"
          : "m-0 rounded-md border border-confirmed/30 bg-confirmed-bg px-3 py-2 text-sm text-confirmed"
      }
    >
      {answerNotice}
    </p>
  ) : null;

  if (project) {
    return (
      <div className="flex flex-col gap-4">
        {notice}
        <AnalysisResults
          result={project.result}
          draft={project.draft}
          isEditing={isEditing}
          onEditingChange={setIsEditing}
          onDraftChange={handleDraftChange}
          onReset={handleReset}
          projectId={project.id}
          source={project.analysisSource}
          versions={project.versions ?? []}
          responses={project.responses ?? []}
          onSaveVersion={handleSaveVersion}
          onApproveVersion={handleApproveVersion}
          onRestoreVersion={handleRestoreVersion}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      {notice}
      <header>
        <h1 className="m-0 text-2xl font-bold tracking-tight sm:text-3xl">
          New project analysis
        </h1>
        <p className="m-0 mt-2 text-muted-foreground">
          Paste the client&apos;s request exactly as received. BriefReady
          preserves the original wording and uses it as evidence for every
          requirement it identifies.
        </p>
      </header>

      <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <label
          htmlFor="project-request"
          className="block text-sm font-medium"
        >
          Project request
        </label>
        <Textarea
          id="project-request"
          ref={textareaRef}
          value={originalRequest}
          onChange={(event) => setOriginalRequest(event.target.value)}
          placeholder="Example: Build a landing page for our new product launch. Include a signup form and finish it by the end of the month."
          disabled={isLoading}
          rows={10}
          maxLength={MAX_REQUEST_LENGTH}
          aria-describedby="request-help"
          className="mt-2 min-h-56"
        />
        <div
          id="request-help"
          className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"
        >
          <span>
            Vague wording is fine — that is exactly what the analysis is for.
          </span>
          <span>
            {originalRequest.length.toLocaleString()} /{" "}
            {MAX_REQUEST_LENGTH.toLocaleString()}
          </span>
        </div>

        {error ? (
          <p
            role="alert"
            className="m-0 mt-3 rounded-md border border-danger/30 bg-danger-bg px-3 py-2 text-sm text-danger"
          >
            {error}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            size="lg"
            onClick={handleAnalyze}
            disabled={isLoading}
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            {isLoading ? "Analyzing…" : "Analyze request"}
          </Button>
          <Button
            variant="ghost"
            size="lg"
            onClick={handleClear}
            disabled={isLoading}
          >
            Clear
          </Button>
        </div>
      </section>

      <section aria-labelledby="samples-heading">
        <div className="flex items-center gap-2">
          <Wand2 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <h2
            id="samples-heading"
            className="m-0 text-sm font-medium text-muted-foreground"
          >
            Try a sample request
          </h2>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {samples.map((sample) => (
            <Button
              key={sample.label}
              variant="secondary"
              size="sm"
              onClick={() => handleSample(sample.value)}
              disabled={isLoading}
            >
              {sample.label}
            </Button>
          ))}
        </div>
      </section>

      <p className="m-0 text-xs text-muted-foreground">
        Requests are processed by this app&apos;s server. Analyses are saved
        only in this browser, so you can reopen them from the dashboard.
      </p>
    </div>
  );
}
