"use client";

import type { ClientResponse } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export function ClientResponses({ responses }: { responses: ClientResponse[] }) {
  if (responses.length === 0) {
    return (
      <section aria-labelledby="responses-heading">
        <h2
          id="responses-heading"
          className="m-0 text-xl font-semibold tracking-tight"
        >
          Client responses
        </h2>
        <p className="m-0 mt-2 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
          No client answers have come in yet. Share the question link to start
          collecting them.
        </p>
      </section>
    );
  }

  return (
    <section aria-labelledby="responses-heading">
      <h2
        id="responses-heading"
        className="m-0 text-xl font-semibold tracking-tight"
      >
        Client responses
      </h2>
      <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
        {responses
          .slice()
          .reverse()
          .map((response) => (
            <li
              key={response.id}
              className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border bg-card p-3"
            >
              <div className="min-w-0 flex-1">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {formatDate(response.receivedAt)}
                </span>
                {response.note ? (
                  <p className="m-0 mt-2 whitespace-pre-wrap rounded-md bg-muted/60 px-3 py-2 text-xs">
                    <span className="font-semibold">Note: </span>
                    {response.note}
                  </p>
                ) : null}
                <dl className="m-0 mt-1 grid gap-1 text-sm">
                  {response.answers.map(({ question, answer }) => (
                    <div key={question} className="sm:grid sm:grid-cols-2 sm:gap-2">
                      <dt className="text-xs font-medium text-muted-foreground">
                        {question}
                      </dt>
                      <dd className="text-xs">{answer}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </li>
          ))}
      </ul>
    </section>
  );
}
