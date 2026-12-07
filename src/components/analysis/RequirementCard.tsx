import { Badge } from "@/components/ui/badge";
import { EvidenceQuote } from "./EvidenceQuote";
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
  technology: "Technology",
  dependency: "Dependency",
  constraint: "Constraint",
};

export function RequirementCard({
  requirement,
}: {
  requirement: Requirement;
}) {
  return (
    <article className="flex h-full flex-col rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="m-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {kindLabels[requirement.kind] ?? requirement.kind}
          </p>
          <h3 className="m-0 mt-0.5 text-base font-semibold">
            {requirement.title}
          </h3>
        </div>
        <Badge variant={badgeVariant[requirement.classification]}>
          {requirement.classification}
        </Badge>
      </div>

      <p className="m-0 mt-2 flex-1 text-sm text-muted-foreground">
        {requirement.description}
      </p>

      <EvidenceQuote evidence={requirement.evidence} className="mt-3" />

      {requirement.clarificationNeeded ? (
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
