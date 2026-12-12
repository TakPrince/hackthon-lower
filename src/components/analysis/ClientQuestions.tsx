"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Copy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { decodeShare, encodeAnswers } from "@/lib/clarification";

export function ClientQuestions() {
  const searchParams = useSearchParams();
  const share = decodeShare(searchParams.get("q"));
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!share) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-border bg-card p-6">
        <h1 className="m-0 text-xl font-semibold">This link is not valid</h1>
        <p className="m-0 mt-2 text-sm text-muted-foreground">
          Ask the freelancer for a new question link.
        </p>
      </div>
    );
  }

  const answered = Object.values(answers).filter((value) => value.trim()).length;

  const handleCopy = async () => {
    const code = encodeAnswers({ p: share.p, a: answers });
    const url = `${window.location.origin}/analyze?reply=${code}`;
    setLink(url);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <header className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <h1 className="m-0 text-2xl font-bold tracking-tight">
          Questions about your project
        </h1>
        <p className="m-0 mt-2 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{share.t}</span> — answer
          what you can. Your replies are added to the brief by the freelancer.
        </p>
        {share.r ? (
          <p className="m-0 mt-3 whitespace-pre-wrap rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
            Request: {share.r}
          </p>
        ) : null}
      </header>

      {share.q.length === 0 ? (
        <p className="m-0 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
          There are no open questions for this brief.
        </p>
      ) : (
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
      )}

      <section className="rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            onClick={handleCopy}
            disabled={answered === 0}
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
            Copy answer link
          </Button>
          <span aria-live="polite" className="text-sm text-muted-foreground">
            {answered} of {share.q.length} answered
          </span>
        </div>
        {link ? (
          <div className="mt-3">
            <p className="m-0 text-sm" role="status">
              {copied
                ? "Answer link copied — send it back to the freelancer."
                : "Copy this link and send it back to the freelancer:"}
            </p>
            {copied ? null : (
              <input
                readOnly
                value={link}
                onFocus={(event) => event.target.select()}
                aria-label="Answer link"
                className="mt-2 w-full rounded-md border border-border bg-background px-3 py-2 text-xs"
              />
            )}
          </div>
        ) : (
          <p className="m-0 mt-3 text-xs text-muted-foreground">
            The link carries your answers back to their brief. Nothing is
            uploaded to a server.
          </p>
        )}
      </section>

      <Link
        href="/"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        What is BriefReady? <ArrowRight className="h-3 w-3" aria-hidden="true" />
      </Link>
    </div>
  );
}
