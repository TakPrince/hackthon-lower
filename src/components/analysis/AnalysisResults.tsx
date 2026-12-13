"use client";

import { useState } from "react";
import { Pencil, RotateCcw, Check, Undo2, Share2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BriefView } from "./BriefView";
import { SummaryBar } from "./SummaryBar";
import { RequirementCard } from "./RequirementCard";
import { AmbiguityList } from "./AmbiguityList";
import { QuestionList } from "./QuestionList";
import { ChecklistView } from "./ChecklistView";
import { DeliverablesChecklist } from "./DeliverablesChecklist";
import { ExportButtons } from "./ExportButtons";
import { VersionHistory } from "./VersionHistory";
import { ClientResponses } from "./ClientResponses";
import { encodeShare } from "@/lib/clarification";
import {
  addDeliverable,
  addQuestion,
  isDraftEdited,
  removeDeliverable,
  removeQuestion,
  setBriefField,
  setQuestion,
  setRequirement,
  toDraft,
  toggleDeliverable,
} from "@/lib/draft";
import type {
  AnalysisResult,
  BriefDraft,
  BriefVersion,
  ClientResponse,
} from "@/lib/types";

const confidenceCopy: Record<AnalysisResult["status"], string> = {
  success: "Brief generated",
  insufficient_information: "More detail needed",
};

export function AnalysisResults({
  result,
  draft,
  isEditing,
  onEditingChange,
  onDraftChange,
  onReset,
  projectId,
  source,
  versions,
  responses,
  onSaveVersion,
  onApproveVersion,
  onRestoreVersion,
}: {
  result: AnalysisResult;
  draft: BriefDraft;
  isEditing: boolean;
  onEditingChange: (editing: boolean) => void;
  onDraftChange: (draft: BriefDraft) => void;
  onReset: () => void;
  projectId: string;
  source?: "model" | "rules";
  versions: BriefVersion[];
  responses: ClientResponse[];
  onSaveVersion: () => void;
  onApproveVersion: (versionId: string) => void;
  onRestoreVersion: (versionId: string) => void;
}) {
  const [shareState, setShareState] = useState<
    "idle" | "sharing" | "copied" | "failed"
  >("idle");
  const isSuccess = result.status === "success";
  const edited = isDraftEdited(draft, result);
  const openQuestions = draft.questions.filter((question) => !question.resolved);
  const checkedDeliverables = draft.deliverables.filter((item) => item.checked);

  const handleResetDraft = () => onDraftChange(toDraft(result));

  const handleShare = async () => {
    const share = {
      p: projectId,
      t: draft.brief.title || result.brief.title,
      r: result.originalRequest.slice(0, 300),
      q: openQuestions.map((question, index) => ({
        id: String(index + 1),
        question: question.question,
      })),
    };
    let url: string;
    setShareState("sharing");
    try {
      const response = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...share,
          q: share.q.map(({ id, question }) => ({ i: id, x: question })),
        }),
      });
      const data = (await response.json()) as { ok: boolean; token?: string };
      if (!response.ok || !data.ok || !data.token) {
        throw new Error("share store unavailable");
      }
      url = `${window.location.origin}/client?s=${data.token}`;
    } catch {
      // Store down: keep the self-contained link so sharing always works.
      url = `${window.location.origin}/client?q=${encodeShare(share)}`;
    }
    try {
      await navigator.clipboard.writeText(url);
      setShareState("copied");
    } catch {
      setShareState("failed");
      window.prompt("Copy this question link", url);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <header className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={isSuccess ? "confirmed" : "unclear"}>
              {confidenceCopy[result.status]}
            </Badge>
            {source ? (
              <Badge
                variant={source === "model" ? "confirmed" : "default"}
                title={
                  source === "model"
                    ? "Extracted with the NVIDIA model; quotes checked against your request"
                    : "Extracted with the local rule engine"
                }
              >
                Analysis: {source === "model" ? "model" : "rules"}
              </Badge>
            ) : null}
            {edited ? <Badge variant="default">Edited</Badge> : null}
            <span className="text-sm text-muted-foreground">
              Saved in this browser
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={isEditing ? "primary" : "secondary"}
              size="sm"
              onClick={() => onEditingChange(!isEditing)}
              aria-pressed={isEditing}
            >
              {isEditing ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Pencil className="h-4 w-4" aria-hidden="true" />
              )}
              {isEditing ? "Done editing" : "Edit brief"}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleShare}
              disabled={openQuestions.length === 0 || shareState === "sharing"}
              title="Send a link the client can answer without signing in"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              {shareState === "sharing"
                ? "Creating link…"
                : shareState === "copied"
                  ? "Link copied"
                  : shareState === "failed"
                    ? "Copy failed — try again"
                    : "Share questions"}
            </Button>
            <ExportButtons result={result} draft={draft} />
          </div>
        </div>

        <h1 className="m-0 mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
          {draft.brief.title || "Analysis result"}
        </h1>
        <p className="m-0 mt-1 text-sm text-muted-foreground">
          {draft.requirements.length} requirement
          {draft.requirements.length === 1 ? "" : "s"} identified ·{" "}
          {openQuestions.length} open question
          {openQuestions.length === 1 ? "" : "s"} · {checkedDeliverables.length}{" "}
          of {draft.deliverables.length} deliverables reviewed
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <span aria-live="polite" className="text-xs text-muted-foreground">
            {isEditing
              ? "Editing — changes save in this browser and are included when you copy."
              : edited
                ? "Edited brief — copy and download include your changes."
                : "Generated from the original request. Use Edit brief to confirm what you know."}
          </span>
          <div className="flex flex-wrap gap-2">
            {edited ? (
              <Button variant="ghost" size="sm" onClick={handleResetDraft}>
                <Undo2 className="h-4 w-4" aria-hidden="true" />
                Reset to generated
              </Button>
            ) : null}
            <Button variant="ghost" size="sm" onClick={onReset}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Analyze another request
            </Button>
          </div>
        </div>
      </header>

      {isSuccess ? null : (
        <section className="rounded-xl border border-unclear/30 bg-unclear-bg p-5">
          <h2 className="m-0 text-lg font-semibold text-unclear">
            Not enough information to generate a brief
          </h2>
          <p className="m-0 mt-2 text-sm text-unclear">
            The request is too vague to identify a project type, scope, or
            deliverable. Use the questions below to fill the gap, then analyze
            the request again with the added detail.
          </p>
        </section>
      )}

      <SummaryBar draft={draft} />

      {isSuccess ? (
        <BriefView
          brief={draft.brief}
          editable={isEditing}
          onChange={(key, value) =>
            onDraftChange(setBriefField(draft, key, value))
          }
        />
      ) : null}

      {isSuccess && draft.requirements.length > 0 ? (
        <section aria-labelledby="requirements-heading">
          <div className="flex items-baseline justify-between gap-2">
            <h2
              id="requirements-heading"
              className="m-0 text-xl font-semibold tracking-tight"
            >
              Requirements
            </h2>
            <span className="text-sm text-muted-foreground">
              {isEditing
                ? "Edit the reading, not the quote"
                : "Each item is backed by a quote from the request"}
            </span>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {draft.requirements.map((requirement) => (
              <RequirementCard
                key={requirement.id}
                requirement={requirement}
                editable={isEditing}
                onChange={(id, patch) =>
                  onDraftChange(setRequirement(draft, id, patch))
                }
              />
            ))}
          </div>
        </section>
      ) : null}

      {isSuccess ? (
        <AmbiguityList ambiguities={result.ambiguities} />
      ) : null}

      {isSuccess ? (
        <DeliverablesChecklist
          items={draft.deliverables}
          editable={isEditing}
          onToggle={(id) =>
            onDraftChange(toggleDeliverable(draft, id))
          }
          onAdd={(label) => onDraftChange(addDeliverable(draft, label))}
          onRemove={(id) => onDraftChange(removeDeliverable(draft, id))}
        />
      ) : null}

      <QuestionList
        questions={draft.questions}
        requirements={draft.requirements}
        editable={isEditing}
        onEdit={(id, patch) => onDraftChange(setQuestion(draft, id, patch))}
        onRemove={(id) => onDraftChange(removeQuestion(draft, id))}
        onAdd={(question) => onDraftChange(addQuestion(draft, question))}
      />

      {isSuccess ? <ChecklistView checklist={result.checklist} /> : null}

      <VersionHistory
        versions={versions}
        draft={draft}
        onSave={onSaveVersion}
        onApprove={onApproveVersion}
        onRestore={onRestoreVersion}
      />

      <ClientResponses responses={responses} />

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
