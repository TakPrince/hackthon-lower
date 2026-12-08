"use client";

import { useState } from "react";
import { ListChecks, Plus, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { DeliverableItem } from "@/lib/types";

export function DeliverablesChecklist({
  items,
  editable,
  onToggle,
  onAdd,
  onRemove,
}: {
  items: DeliverableItem[];
  editable: boolean;
  onToggle: (id: string) => void;
  onAdd: (label: string) => void;
  onRemove: (id: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const checked = items.filter((item) => item.checked).length;

  const handleAdd = () => {
    if (draft.trim().length === 0) return;
    onAdd(draft);
    setDraft("");
  };

  return (
    <section
      aria-labelledby="deliverables-heading"
      className="rounded-xl border border-border bg-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="deliverables-heading"
          className="m-0 flex items-center gap-2 text-xl font-semibold tracking-tight"
        >
          <ListChecks
            className="h-5 w-5 text-primary"
            aria-hidden="true"
          />
          Deliverables checklist
        </h2>
        <span className="text-sm text-muted-foreground">
          {checked} of {items.length} reviewed
        </span>
      </div>

      {items.length === 0 ? (
        <p className="m-0 mt-3 rounded-lg border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
          No confirmed deliverables yet. Confirm requirements above, or add a
          deliverable of your own.
        </p>
      ) : (
        <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-start gap-3 rounded-md border border-border px-3 py-2.5"
            >
              <input
                type="checkbox"
                id={`deliverable-${item.id}`}
                checked={item.checked}
                onChange={() => onToggle(item.id)}
                className="mt-1 h-4 w-4 shrink-0 accent-[var(--confirmed)]"
              />
              <div className="min-w-0 flex-1">
                <label
                  htmlFor={`deliverable-${item.id}`}
                  className={
                    item.checked
                      ? "text-sm font-medium text-muted-foreground line-through"
                      : "text-sm font-medium"
                  }
                >
                  {item.label}
                </label>
                {item.detail ? (
                  <p className="m-0 text-sm text-muted-foreground">
                    {item.detail}
                  </p>
                ) : null}
              </div>
              {item.origin === "custom" ? (
                <Badge variant="default">Custom</Badge>
              ) : null}
              {editable ? (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${item.label}`}
                  onClick={() => onRemove(item.id)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {editable ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <label htmlFor="new-deliverable" className="sr-only">
            New deliverable
          </label>
          <input
            id="new-deliverable"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                handleAdd();
              }
            }}
            placeholder="Add a deliverable, e.g. Admin dashboard"
            className="min-w-0 flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={handleAdd}
            disabled={draft.trim().length === 0}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add
          </Button>
        </div>
      ) : null}
    </section>
  );
}
