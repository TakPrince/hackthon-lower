"use client";

import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { BRIEF_FIELDS, fieldStatus } from "@/lib/draft";
import type { Brief } from "@/lib/types";

export function BriefView({
  brief,
  editable,
  onChange,
}: {
  brief: Brief;
  editable: boolean;
  onChange: (key: keyof Brief, value: string) => void;
}) {
  return (
    <section
      aria-labelledby="brief-heading"
      className="rounded-xl border border-border bg-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="brief-heading"
          className="m-0 text-xl font-semibold tracking-tight"
        >
          Structured brief
        </h2>
        {editable ? (
          <span className="text-sm text-muted-foreground">
            Editing the brief confirms what you know
          </span>
        ) : brief.title ? (
          <span className="text-sm text-muted-foreground">{brief.title}</span>
        ) : null}
      </div>

      {editable ? (
        <div className="mt-4 flex flex-col gap-4">
          <div>
            <label
              htmlFor="brief-title"
              className="block text-sm font-medium"
            >
              Brief title
            </label>
            <input
              id="brief-title"
              value={brief.title}
              onChange={(event) => onChange("title", event.target.value)}
              className="mt-1.5 w-full rounded-md border border-border bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            />
          </div>

          {BRIEF_FIELDS.map((field) => {
            const status = fieldStatus(brief[field.key]);
            const inputId = `brief-${field.key}`;
            return (
              <div key={field.key}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor={inputId}
                    className="text-sm font-medium"
                  >
                    {field.label}
                  </label>
                  <Badge
                    variant={status === "confirmed" ? "confirmed" : "unclear"}
                  >
                    {status === "confirmed" ? "Confirmed" : "To be confirmed"}
                  </Badge>
                </div>
                <Textarea
                  id={inputId}
                  value={brief[field.key]}
                  onChange={(event) =>
                    onChange(field.key, event.target.value)
                  }
                  rows={2}
                  className="mt-1.5"
                />
              </div>
            );
          })}
        </div>
      ) : (
        <dl className="m-0 mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2">
          {BRIEF_FIELDS.map((field) => {
            const raw = brief[field.key] ?? "";
            const status = fieldStatus(raw);
            return (
              <div key={field.key} className="min-w-0">
                <dt className="m-0 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {field.label}
                </dt>
                <dd
                  className={
                    status === "unconfirmed"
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
      )}
    </section>
  );
}
