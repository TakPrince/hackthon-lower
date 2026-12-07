import type { Question, Requirement } from "@/lib/types";
import { Badge } from "@/components/ui/badge";

const priorityVariant: Record<Question["priority"], "high" | "medium" | "low"> =
  {
    high: "high",
    medium: "medium",
    low: "low",
  };

export function QuestionList({
  questions,
  requirements,
}: {
  questions: Question[];
  requirements: Requirement[];
}) {
  if (questions.length === 0) {
    return (
      <section aria-labelledby="questions-heading">
        <h2
          id="questions-heading"
          className="m-0 text-xl font-semibold tracking-tight"
        >
          Clarifying questions
        </h2>
        <p className="m-0 mt-2 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
          No blocking questions were identified. Confirm the brief with the
          client before starting work.
        </p>
      </section>
    );
  }

  const titleById = new Map(
    requirements.map((requirement) => [requirement.id, requirement.title])
  );

  return (
    <section aria-labelledby="questions-heading">
      <div className="flex items-baseline justify-between gap-2">
        <h2
          id="questions-heading"
          className="m-0 text-xl font-semibold tracking-tight"
        >
          Clarifying questions
        </h2>
        <span className="text-sm text-muted-foreground">
          Ask these before estimating
        </span>
      </div>

      <ol className="m-0 mt-3 flex list-none flex-col gap-3 p-0">
        {questions.map((question, index) => (
          <li
            key={question.id}
            className="rounded-lg border border-border bg-card p-4"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="m-0 font-medium">{question.question}</p>
                  <Badge variant={priorityVariant[question.priority]}>
                    {question.priority} priority
                  </Badge>
                </div>
                <p className="m-0 mt-1 text-sm text-muted-foreground">
                  {question.rationale}
                </p>
                {question.relatedRequirementIds.length > 0 ? (
                  <p className="m-0 mt-2 text-xs text-muted-foreground">
                    Related to:{" "}
                    {question.relatedRequirementIds
                      .map((id) => titleById.get(id))
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                ) : null}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
