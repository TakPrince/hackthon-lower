import type { Brief } from "@/lib/types";

const sections: Array<{ key: keyof Brief; label: string }> = [
  { key: "projectOverview", label: "Project overview" },
  { key: "objectives", label: "Objectives" },
  { key: "confirmedDeliverables", label: "Confirmed deliverables" },
  { key: "confirmedRequirements", label: "Confirmed requirements" },
  { key: "technicalConstraints", label: "Technical constraints" },
  { key: "timelineAndResponsibilities", label: "Timeline and responsibilities" },
  { key: "scopeOfWork", label: "Scope of work" },
  { key: "unresolvedRequirements", label: "Unresolved requirements" },
];

function isUnconfirmed(value: string) {
  return value.trim().toLowerCase().startsWith("to be confirmed");
}

export function BriefView({ brief }: { brief: Brief }) {
  return (
    <section
      aria-labelledby="brief-heading"
      className="rounded-xl border border-border bg-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="brief-heading" className="m-0 text-xl font-semibold tracking-tight">
          Structured brief
        </h2>
        {brief.title ? (
          <span className="text-sm text-muted-foreground">{brief.title}</span>
        ) : null}
      </div>

      <dl className="m-0 mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2">
        {sections.map((section) => {
          const raw = brief[section.key] ?? "";
          const unconfirmed = isUnconfirmed(raw);
          return (
            <div key={section.key} className="min-w-0">
              <dt className="m-0 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {section.label}
              </dt>
              <dd
                className={
                  unconfirmed
                    ? "m-0 mt-1 text-sm italic text-muted-foreground"
                    : "m-0 mt-1 text-sm"
                }
              >
                {raw.trim().length > 0 ? raw : "To be confirmed."}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
