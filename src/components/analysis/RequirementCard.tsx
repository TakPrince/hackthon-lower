"use client";

import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { CLASSIFICATIONS } from "@/lib/draft";
import type { Classification, Requirement } from "@/lib/types";

const badgeVariant: Record<Classification, "confirmed" | "unclear" | "missing"> =
  {
    Confirmed: "confirmed",
    Unclear: "unclear",
    Missing: "missing",
  };

const kindLabels: Record<string, string> = {
  project_type: "Project type",
  deadline: "Timeline",
  pages: "Pages",
  feature: "Feature",
  scope: "Scope check",
  technology: "Technology",
  dependency: "Dependency",
  constraint: "Constraint",
};

export function RequirementCard({
  requirement,
  editable = false,
  onChange,
}: {
  requirement: Requirement;
  editable?: boolean;
  onChange?: (
    id: string,
    patch: Partial<
      Pick<
        Requirement,
        "title" | "description" | "classification" | "clarificationNeeded"
      >
    >
  ) => void;
}) {
  const kind = kindLabels[requirement.kind] ?? requirement.kind;
  const inputId = `requirement-${requirement.id}`;

  return (
    <article className="flex h-full flex-col rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="m-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {kind}
          </p>
          {editable ? (
            <label htmlFor={`${inputId}-title`} className="sr-only">
              {kind} title
            </label>
          ) : null}
          {editable ? (
            <input
              id={`${inputId}-title`}
              value={requirement.title}
              onChange={(event) =>
                onChange?.(requirement.id, { title: event.target.value })
              }
              className="mt-0.5 w-full rounded-md border border-border bg-background px-2 py-1 text-base font-semibold shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            />
          ) : (
            <h3 className="m-0 mt-0.5 text-base font-semibold">
              {requirement.title}
            </h3>
          )}
        </div>
        {editable ? (
          <label className="shrink-0">
            <span className="sr-only">Classification</span>
            <select
              value={requirement.classification}
              onChange={(event) =>
                onChange?.(requirement.id, {
                  classification: event.target.value as Classification,
                })
              }
              className="rounded-md border border-border bg-background px-2 py-1 text-xs font-medium shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              {CLASSIFICATIONS.map((classification) => (
                <option key={classification} value={classification}>
                  {classification}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <Badge variant={badgeVariant[requirement.classification]}>
            {requirement.classification}
          </Badge>
        )}
      </div>

      {editable ? (
        <>
          <label htmlFor={`${inputId}-description`} className="sr-only">
            Description
          </label>
          <Textarea
            id={`${inputId}-description`}
            value={requirement.description}
            onChange={(event) =>
              onChange?.(requirement.id, { description: event.target.value })
            }
            rows={2}
            className="mt-2"
          />
        </>
      ) : (
        <p className="m-0 mt-2 flex-1 text-sm text-muted-foreground">
          {requirement.description}
        </p>
      )}

      <div className="mt-3">
        <p className="m-0 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Evidence
          {editable ? (
            <span className="normal-case tracking-normal text-muted-foreground">
              (quoted from the request, not editable)
            </span>
          ) : null}
        </p>
        {requirement.evidence.length > 0 ? (
          <ul className="m-0 mt-1.5 flex list-none flex-col gap-1.5 p-0">
            {requirement.evidence.map((item, index) => (
              <li
                key={`${item.start}-${item.end}-${index}`}
                className="rounded border-l-2 border-primary/50 bg-muted/60 px-3 py-2 text-sm italic text-foreground"
              >
                “{item.quote}”
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 mt-1 text-sm text-muted-foreground">
            Not mentioned in the request.
          </p>
        )}
      </div>

      {editable ? (
        <>
          <label
            htmlFor={`${inputId}-clarify`}
            className="mt-3 text-xs font-medium uppercase tracking-wide text-muted-foreground"
          >
            Clarification needed
          </label>
          <Textarea
            id={`${inputId}-clarify`}
            value={requirement.clarificationNeeded ?? ""}
            onChange={(event) =>
              onChange?.(requirement.id, {
                clarificationNeeded:
                  event.target.value.trim().length > 0
                    ? event.target.value
                    : null,
              })
            }
            rows={2}
            placeholder="Leave empty once the question is answered"
            className="mt-1"
          />
        </>
      ) : requirement.clarificationNeeded ? (
        <p className="m-0 mt-3 rounded-md border border-unclear/30 bg-unclear-bg px-3 py-2 text-sm text-unclear">
          <span className="font-medium">Clarify: </span>
          {requirement.clarificationNeeded}
        </p>
      ) : null}

      {requirement.impactAreas.length > 0 ? (
        <ul className="m-0 mt-3 flex list-none flex-wrap gap-1.5 p-0">
          {requirement.impactAreas.map((area) => (
            <li
              key={area}
              className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"
            >
              {area}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}
