import { AlertCircle, CheckCircle2, CircleSlash } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { ChecklistItem } from "@/lib/types";

const statusMeta = {
  complete: {
    icon: CheckCircle2,
    label: "Ready",
    variant: "confirmed" as const,
    iconClass: "text-confirmed",
  },
  needs_confirmation: {
    icon: AlertCircle,
    label: "Needs confirmation",
    variant: "unclear" as const,
    iconClass: "text-unclear",
  },
  missing: {
    icon: CircleSlash,
    label: "Missing",
    variant: "missing" as const,
    iconClass: "text-missing",
  },
};

export function ChecklistView({ checklist }: { checklist: ChecklistItem[] }) {
  if (checklist.length === 0) return null;

  const ready = checklist.filter((item) => item.status === "complete").length;
  const percent = Math.round((ready / checklist.length) * 100);

  return (
    <section
      aria-labelledby="checklist-heading"
      className="rounded-xl border border-border bg-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="checklist-heading"
          className="m-0 text-xl font-semibold tracking-tight"
        >
          Readiness checklist
        </h2>
        <span className="text-sm text-muted-foreground">
          {ready} of {checklist.length} ready · {percent}%
        </span>
      </div>

      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-confirmed transition-all"
          style={{ width: `${percent}%` }}
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Brief readiness"
        />
      </div>

      <ul className="m-0 mt-4 flex list-none flex-col gap-2 p-0">
        {checklist.map((item) => {
          const meta = statusMeta[item.status];
          const Icon = meta.icon;
          return (
            <li
              key={item.id}
              className="flex items-start gap-3 rounded-md border border-border px-3 py-2.5"
            >
              <Icon
                className={`mt-0.5 h-4 w-4 shrink-0 ${meta.iconClass}`}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="m-0 text-sm font-medium">{item.title}</p>
                <p className="m-0 text-sm text-muted-foreground">
                  {item.description}
                </p>
              </div>
              <Badge variant={meta.variant}>{meta.label}</Badge>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
