"use client";

import { useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2, Sparkles, Wand2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AnalysisResults } from "./AnalysisResults";
import { getLastRequest, getProject, saveProject } from "@/lib/storage";
import { useHydrated } from "@/lib/use-hydrated";
import type { AnalysisResult, ApiResponse } from "@/lib/types";

const MAX_LENGTH = 20_000;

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

function loadInitialState(projectId: string | null): {
  request: string;
  result: AnalysisResult | null;
} {
  if (typeof window === "undefined") {
    return { request: "", result: null };
  }

  if (projectId) {
    const project = getProject(projectId);
    if (project) {
      return { request: project.originalRequest, result: project.result };
    }
  }

  return { request: getLastRequest(), result: null };
}

export function AnalyzeWorkspace() {
  const searchParams = useSearchParams();
  const hydrated = useHydrated();
  const projectId = searchParams.get("project");

  if (!hydrated) {
    return <WorkspaceSkeleton />;
  }

  return <Workspace key={projectId ?? "new"} projectId={projectId} />;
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

function Workspace({ projectId }: { projectId: string | null }) {
  const [initial] = useState(() => loadInitialState(projectId));
  const [originalRequest, setOriginalRequest] = useState(initial.request);
  const [result, setResult] = useState<AnalysisResult | null>(initial.result);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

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

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20_000);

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

      setResult(data.result);
      saveProject(data.result);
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
    setResult(null);
    setError(null);
    focusInput();
  };

  const handleReset = () => {
    setResult(null);
    setOriginalRequest("");
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
    focusInput();
  };

  const handleSample = (value: string) => {
    setOriginalRequest(value);
    setResult(null);
    setError(null);
    focusInput();
  };

  if (result) {
    return <AnalysisResults result={result} onReset={handleReset} />;
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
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
          maxLength={MAX_LENGTH}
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
            {MAX_LENGTH.toLocaleString()}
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
