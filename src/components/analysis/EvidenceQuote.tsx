import type { Evidence } from "@/lib/types";

export function EvidenceQuote({
  evidence,
  className,
}: {
  evidence: Evidence[];
  className?: string;
}) {
  if (evidence.length === 0) return null;

  return (
    <div className={className}>
      <p className="m-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Evidence
      </p>
      <ul className="m-0 mt-1.5 flex list-none flex-col gap-1.5 p-0">
        {evidence.map((item, index) => (
          <li
            key={`${item.start}-${item.end}-${index}`}
            className="rounded border-l-2 border-primary/50 bg-muted/60 px-3 py-2 text-sm italic text-foreground"
          >
            “{item.quote}”
          </li>
        ))}
      </ul>
    </div>
  );
}
