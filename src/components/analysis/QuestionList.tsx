"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { DraftQuestion, Question, Requirement } from "@/lib/types";

const priorityVariant: Record<Question["priority"], "high" | "medium" | "low"> =
  {
    high: "high",
    medium: "medium",
    low: "low",
  };

export function QuestionList({
  questions,
  requirements,
  editable = false,
  onEdit,
  onRemove,
  onAdd,
}: {
  questions: DraftQuestion[];
  requirements: Requirement[];
  editable?: boolean;
  onEdit?: (
    id: string,
    patch: Partial<Pick<DraftQuestion, "question" | "resolved">>
  ) => void;
  onRemove?: (id: string) => void;
  onAdd?: (question: string) => void;
}) {
  const [draft, setDraft] = useState("");

  const handleAdd = () => {
    if (draft.trim().length === 0) return;
    onAdd?.(draft);
    setDraft("");
  };

  const titleById = new Map(
    requirements.map((requirement) => [requirement.id, requirement.title])
  );
  const openCount = questions.filter((question) => !question.resolved).length;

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
          {openCount === 0 && questions.length > 0
            ? "All questions answered"
            : `${openCount} open · ask before estimating`}
        </span>
      </div>

      {questions.length === 0 ? (
        <p className="m-0 mt-2 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
          No blocking questions were identified. Confirm the brief with the
          client before starting work.
        </p>
      ) : (
        <ol className="m-0 mt-3 flex list-none flex-col gap-3 p-0">
          {questions.map((question, index) => (
            <li
              key={question.id}
              className={
                question.resolved
                  ? "rounded-lg border border-border bg-muted/40 p-4"
                  : "rounded-lg border border-border bg-card p-4"
              }
            >
              <div className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start gap-2">
                    {editable ? (
                      <>
                        <label
                          htmlFor={`question-${question.id}`}
                          className="sr-only"
                        >
                          Question {index + 1}
                        </label>
                        <Textarea
                          id={`question-${question.id}`}
                          value={question.question}
                          onChange={(event) =>
                            onEdit?.(question.id, {
                              question: event.target.value,
                            })
                          }
                          rows={2}
                          className="min-w-0 flex-1"
                        />
                      </>
                    ) : (
                      <p
                        className={
                          question.resolved
                            ? "m-0 font-medium text-muted-foreground line-through"
                            : "m-0 font-medium"
                        }
                      >
                        {question.question}
                      </p>
                    )}
                    <Badge variant={priorityVariant[question.priority]}>
                      {question.priority} priority
                    </Badge>
                    {question.resolved ? (
                      <Badge variant="confirmed">Answered</Badge>
                    ) : null}
                  </div>

                  <p className="m-0 mt-1 text-sm text-muted-foreground">
                    {question.rationale}
                  </p>

                  {question.answer ? (
                    <p className="m-0 mt-2 rounded-md border border-confirmed/30 bg-confirmed-bg px-3 py-2 text-sm">
                      <span className="font-medium text-confirmed">
                        Client answer:{" "}
                      </span>
                      {question.answer}
                    </p>
                  ) : null}

                  {question.relatedRequirementIds.length > 0 ? (
                    <p className="m-0 mt-2 text-xs text-muted-foreground">
                      Related to:{" "}
                      {question.relatedRequirementIds
                        .map((id) => titleById.get(id))
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  ) : null}

                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <label className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={question.resolved}
                        onChange={(event) =>
                          onEdit?.(question.id, {
                            resolved: event.target.checked,
                          })
                        }
                        className="h-4 w-4 accent-[var(--confirmed)]"
                      />
                      Mark answered
                    </label>
                    {editable ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onRemove?.(question.id)}
                        aria-label={`Remove question ${index + 1}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Remove
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      {editable ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label htmlFor="new-question" className="sr-only">
            New question
          </label>
          <input
            id="new-question"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                handleAdd();
              }
            }}
            placeholder="Add a question to ask the client"
            className="min-w-0 flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={handleAdd}
            disabled={draft.trim().length === 0}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add question
          </Button>
        </div>
      ) : null}
    </section>
  );
}
