import type { Ambiguity } from "@/lib/types";
import { EvidenceQuote } from "./EvidenceQuote";

export function AmbiguityList({ ambiguities }: { ambiguities: Ambiguity[] }) {
  if (ambiguities.length === 0) {
    return (
      <section aria-labelledby="ambiguities-heading">
        <h2
          id="ambiguities-heading"
          className="m-0 text-xl font-semibold tracking-tight"
        >
          Ambiguities
        </h2>
        <p className="m-0 mt-2 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
          No vague or ambiguous terms were detected in the request.
        </p>
      </section>
    );
  }

  return (
    <section aria-labelledby="ambiguities-heading">
      <div className="flex items-baseline justify-between gap-2">
        <h2
          id="ambiguities-heading"
          className="m-0 text-xl font-semibold tracking-tight"
        >
          Ambiguities
        </h2>
        <span className="text-sm text-muted-foreground">
          {ambiguities.length} term{ambiguities.length === 1 ? "" : "s"} to clarify
        </span>
      </div>

      <ul className="m-0 mt-3 flex list-none flex-col gap-3 p-0">
        {ambiguities.map((ambiguity) => (
          <li
            key={ambiguity.id}
            className="rounded-lg border border-unclear/30 bg-card p-4"
          >
            <div className="flex items-center gap-2">
              <span className="rounded bg-unclear-bg px-2 py-0.5 text-sm font-semibold text-unclear">
                “{ambiguity.term}”
              </span>
            </div>
            <p className="m-0 mt-2 text-sm text-muted-foreground">
              {ambiguity.explanation}
            </p>
            <EvidenceQuote evidence={[ambiguity.evidence]} className="mt-3" />
            <p className="m-0 mt-3 text-sm">
              <span className="font-medium text-unclear">Ask: </span>
              {ambiguity.clarificationNeeded}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
