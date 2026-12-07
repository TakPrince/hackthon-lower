import { RotateCcw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BriefView } from "./BriefView";
import { SummaryBar } from "./SummaryBar";
import { RequirementCard } from "./RequirementCard";
import { AmbiguityList } from "./AmbiguityList";
import { QuestionList } from "./QuestionList";
import { ChecklistView } from "./ChecklistView";
import { ExportButtons } from "./ExportButtons";
import type { AnalysisResult } from "@/lib/types";

const confidenceCopy: Record<AnalysisResult["status"], string> = {
  success: "Brief generated",
  insufficient_information: "More detail needed",
};

export function AnalysisResults({
  result,
  onReset,
}: {
  result: AnalysisResult;
  onReset: () => void;
}) {
  const isSuccess = result.status === "success";

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={isSuccess ? "confirmed" : "unclear"}>
              {confidenceCopy[result.status]}
            </Badge>
            <span className="text-sm text-muted-foreground">
              Saved to recent projects
            </span>
          </div>
          <h1 className="m-0 mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            {result.brief.title || "Analysis result"}
          </h1>
          <p className="m-0 mt-1 text-sm text-muted-foreground">
            {result.requirements.length} requirement
            {result.requirements.length === 1 ? "" : "s"} identified ·{" "}
            {result.ambiguities.length} ambigu
            {result.ambiguities.length === 1 ? "ity" : "ities"} ·{" "}
            {result.questions.length} open question
            {result.questions.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <ExportButtons result={result} />
          <Button variant="ghost" size="sm" onClick={onReset}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Analyze another request
          </Button>
        </div>
      </header>

      {isSuccess ? (
        <>
          <SummaryBar result={result} />
          <BriefView brief={result.brief} />
        </>
      ) : (
        <section className="rounded-xl border border-unclear/30 bg-unclear-bg p-5">
          <h2 className="m-0 text-lg font-semibold text-unclear">
            Not enough information to generate a brief
          </h2>
          <p className="m-0 mt-2 text-sm text-unclear">
            The request is too vague to identify a project type, scope, or
            deliverable. Answer the questions below, then analyze the request
            again with the added detail.
          </p>
        </section>
      )}

      {isSuccess && result.requirements.length > 0 ? (
        <section aria-labelledby="requirements-heading">
          <div className="flex items-baseline justify-between gap-2">
            <h2
              id="requirements-heading"
              className="m-0 text-xl font-semibold tracking-tight"
            >
              Requirements
            </h2>
            <span className="text-sm text-muted-foreground">
              Each item is backed by a quote from the request
            </span>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {result.requirements.map((requirement) => (
              <RequirementCard
                key={requirement.id}
                requirement={requirement}
              />
            ))}
          </div>
        </section>
      ) : null}

      {isSuccess ? (
        <AmbiguityList ambiguities={result.ambiguities} />
      ) : null}

      <QuestionList
        questions={result.questions}
        requirements={result.requirements}
      />

      {isSuccess ? <ChecklistView checklist={result.checklist} /> : null}

      <section
        aria-labelledby="original-heading"
        className="rounded-xl border border-border bg-card p-5 sm:p-6"
      >
        <h2
          id="original-heading"
          className="m-0 text-xl font-semibold tracking-tight"
        >
          Original request
        </h2>
        <p className="m-0 mt-2 whitespace-pre-wrap rounded-md bg-muted/60 px-3 py-2 text-sm text-muted-foreground">
          {result.originalRequest}
        </p>
        <p className="m-0 mt-2 text-xs text-muted-foreground">
          The wording above is preserved exactly as received and is the source
          of all evidence quotes.
        </p>
      </section>
    </div>
  );
}
