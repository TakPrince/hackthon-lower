"use client";

import { calculateReadiness } from "@/lib/draft";
import type { BriefDraft } from "@/lib/types";

export function SummaryBar({ draft }: { draft: BriefDraft }) {
  const readiness = calculateReadiness(draft);

  const confirmed = draft.requirements.filter(
    (item) => item.classification === "Confirmed"
  ).length;
  const unclear = draft.requirements.filter(
    (item) => item.classification === "Unclear"
  ).length;
  const missing = draft.requirements.filter(
    (item) => item.classification === "Missing"
  ).length;
  const openQuestions = draft.questions.filter(
    (question) => !question.resolved
  ).length;

  const stats = [
    { label: "Confirmed", value: confirmed, className: "text-confirmed" },
    { label: "Unclear", value: unclear, className: "text-unclear" },
    { label: "Missing", value: missing, className: "text-missing" },
    {
      label: "Open questions",
      value: openQuestions,
      className: "text-foreground",
    },
  ];

  return (
    <section aria-label="Analysis summary" className="flex flex-col gap-3">
      <div className="rounded-xl border border-border bg-card px-4 py-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="m-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Brief readiness
          </p>
          <p className="m-0 text-sm text-muted-foreground">
            {readiness.confirmedFields}/{readiness.totalFields} brief fields ·{" "}
            {readiness.confirmedRequirements}/{readiness.totalRequirements}{" "}
            requirements confirmed · {readiness.resolvedQuestions}/
            {readiness.totalQuestions} questions answered
          </p>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-confirmed transition-all"
              style={{ width: `${readiness.percent}%` }}
              role="progressbar"
              aria-valuenow={readiness.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Brief readiness"
            />
          </div>
          <span className="shrink-0 text-lg font-semibold text-confirmed">
            {readiness.percent}%
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-lg border border-border bg-card px-4 py-3"
          >
            <p className="m-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {stat.label}
            </p>
            <p className={`m-0 mt-0.5 text-2xl font-semibold ${stat.className}`}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
