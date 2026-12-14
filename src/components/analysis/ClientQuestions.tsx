"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Copy, Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  decodeShare,
  encodeAnswers,
  type SharedQuestions,
} from "@/lib/clarification";

export function ClientQuestions() {
  const searchParams = useSearchParams();
  const token = searchParams.get("s");
  const [share, setShare] = useState<SharedQuestions | null>(() =>
    decodeShare(searchParams.get("q"))
  );
  const loading = Boolean(token) && !share;
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [stage, setStage] = useState<"answer" | "sending" | "thanks" | "fallback">(
    "answer"
  );
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || share) return;
    let active = true;
    void (async () => {
      try {
        const response = await fetch(
          `/api/share?token=${encodeURIComponent(token)}`
        );
        if (!response.ok) return;
        const data = (await response.json()) as {
          ok: boolean;
          share?: SharedQuestions;
        };
        if (active && data.ok && data.share) setShare(data.share);
      } catch {
        // No share found: the invalid-link notice below is enough.
      }
    })();
    return () => {
      active = false;
    };
  }, [token, share]);

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-border bg-card p-6">
        <p className="m-0 text-sm text-muted-foreground" aria-busy="true">
          Loading questions…
        </p>
      </div>
    );
  }

  if (!share) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-border bg-card p-6">
        <h1 className="m-0 text-xl font-semibold">This link is not valid</h1>
        <p className="m-0 mt-2 text-sm text-muted-foreground">
          It may have expired. Ask the freelancer for a new question link.
        </p>
      </div>
    );
  }

  const answered = Object.values(answers).filter((value) => value.trim()).length;

  const handleSend = async () => {
    setError(null);
    setStage("sending");
    try {
      const payload = {
        projectId: share.p,
        answers: share.q
          .filter((question) => answers[question.id]?.trim())
          .map((question) => ({
            question: question.question,
            answer: answers[question.id].trim(),
          })),
        ...(note.trim() ? { note: note.trim() } : {}),
      };
      const response = await fetch("/api/answers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error("send failed");
      setStage("thanks");
    } catch {
      // Store unreachable: keep the client's answers recoverable by link.
      setError("Could not send automatically. Copy the link instead.");
      setStage("fallback");
    }
  };

  const handleCopyFallback = async () => {
    const url = `${window.location.origin}/analyze?reply=${encodeAnswers({
      p: share.p,
      a: answers,
      n: note.trim(),
    })}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setStage("thanks");
    } catch {
      setError("Copy failed. Keep this page open and ask the freelancer.");
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      {stage === "thanks" ? (
        <header className="rounded-xl border border-border bg-card p-5 sm:p-6">
          <h1 className="m-0 text-2xl font-bold tracking-tight">Thanks</h1>
          <p className="m-0 mt-2 text-sm text-muted-foreground">
            Your answers and any note have been sent to the freelancer and will
            appear in the project.
          </p>
        </header>
      ) : (
        <>
          <header className="rounded-xl border border-border bg-card p-5 sm:p-6">
            <h1 className="m-0 text-2xl font-bold tracking-tight">
              Questions about your project
            </h1>
            <p className="m-0 mt-2 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{share.t}</span> —
              answer what you can. Your replies are added to the brief by the
              freelancer.
            </p>
            {share.r ? (
              <p className="m-0 mt-3 whitespace-pre-wrap rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                Request: {share.r}
              </p>
            ) : null}
          </header>

          <ol className="m-0 flex list-none flex-col gap-4 p-0">
            {share.q.map((question, index) => (
              <li
                key={question.id}
                className="rounded-lg border border-border bg-card p-4"
              >
                <label
                  htmlFor={`client-q-${question.id}`}
                  className="flex gap-3 text-sm font-medium"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs text-muted-foreground">
                    {index + 1}
                  </span>
                  {question.question}
                </label>
                <Textarea
                  id={`client-q-${question.id}`}
                  value={answers[question.id] ?? ""}
                  onChange={(event) =>
                    setAnswers((current) => ({
                      ...current,
                      [question.id]: event.target.value,
                    }))
                  }
                  rows={2}
                  placeholder="Your answer"
                  className="mt-3"
                />
              </li>
            ))}
          </ol>

          <section className="rounded-xl border border-border bg-card p-5">
            <label htmlFor="client-note" className="text-sm font-medium">
              Anything else the freelancer should know?
            </label>
            <Textarea
              id="client-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              placeholder="Optional note"
              className="mt-3"
            />
            <p className="m-0 mt-2 text-xs text-muted-foreground">
              Optional — sent together with your answers.
            </p>
          </section>

          <section className="rounded-xl border border-border bg-card p-5">
            <p className="m-0 text-sm text-muted-foreground">
              {answered} of {share.q.length} answered
            </p>
            {error ? (
              <p className="m-0 mt-2 text-sm text-danger" role="alert">
                {error}
              </p>
            ) : null}
            {stage === "fallback" ? (
              <div className="mt-4">
                <Button variant="primary" onClick={handleCopyFallback}>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Copy link
                </Button>
                {copied ? (
                  <p className="m-0 mt-2 text-xs text-confirmed">
                    Link copied — send it to the freelancer.
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="mt-4">
                <Button
                  variant="primary"
                  onClick={handleSend}
                  disabled={(answered === 0 && !note.trim()) || stage === "sending"}
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {stage === "sending" ? "Sending…" : "Send answers"}
                </Button>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
