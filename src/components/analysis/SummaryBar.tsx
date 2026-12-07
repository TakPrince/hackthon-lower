import type { AnalysisResult } from "@/lib/types";

export function SummaryBar({ result }: { result: AnalysisResult }) {
  const confirmed = result.requirements.filter(
    (item) => item.classification === "Confirmed"
  ).length;
  const unclear = result.requirements.filter(
    (item) => item.classification === "Unclear"
  ).length;
  const missing = result.requirements.filter(
    (item) => item.classification === "Missing"
  ).length;

  const stats = [
    { label: "Confirmed", value: confirmed, className: "text-confirmed" },
    { label: "Unclear", value: unclear, className: "text-unclear" },
    { label: "Missing", value: missing, className: "text-missing" },
    {
      label: "Open questions",
      value: result.questions.length,
      className: "text-foreground",
    },
  ];

  return (
    <section
      aria-label="Analysis summary"
      className="grid grid-cols-2 gap-3 sm:grid-cols-4"
    >
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="rounded-lg border border-border bg-card px-4 py-3"
        >
          <p className="m-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {stat.label}
          </p>
          <p className={`m-0 mt-0.5 text-2xl font-semibold ${stat.className}`}>
            {stat.value}
          </p>
        </div>
      ))}
    </section>
  );
}
