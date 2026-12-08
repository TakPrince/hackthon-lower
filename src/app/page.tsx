import Link from "next/link";
import { ArrowRight, FileSearch, ListChecks, MessageSquareText } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RecentProjects } from "@/components/dashboard/RecentProjects";

const steps = [
  {
    icon: FileSearch,
    title: "Paste the request",
    description:
      "Use the client's exact wording. BriefReady keeps the original text as evidence.",
  },
  {
    icon: MessageSquareText,
    title: "See what is missing",
    description:
      "Requirements are classified as confirmed, unclear, or missing, with the quote behind each one.",
  },
  {
    icon: ListChecks,
    title: "Review and copy",
    description:
      "Edit the brief, check off deliverables, mark questions answered — then copy the reviewed document or download it as Markdown.",
  },
];

export default function Dashboard() {
  return (
    <div className="flex flex-col gap-10">
      <section className="rounded-2xl border border-border bg-gradient-to-br from-accent via-background to-background p-6 sm:p-10">
        <Badge variant="confirmed">Evidence-based analysis</Badge>
        <h1 className="m-0 mt-4 max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
          Turn an incomplete request into a project brief you can act on.
        </h1>
        <p className="m-0 mt-4 max-w-2xl text-base text-muted-foreground">
          BriefReady separates what the client actually said from what still
          needs to be confirmed — so scope, timeline, and open questions are
          clear before work starts.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button asChild variant="primary" size="lg">
            <Link href="/analyze">
              Start new analysis
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
          <Button asChild variant="secondary" size="lg">
            <Link href="#recent">View recent projects</Link>
          </Button>
        </div>
      </section>

      <section aria-labelledby="how-it-works">
        <h2
          id="how-it-works"
          className="m-0 text-xl font-semibold tracking-tight"
        >
          How it works
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {steps.map((step) => (
            <div
              key={step.title}
              className="rounded-lg border border-border bg-card p-5"
            >
              <step.icon
                className="h-5 w-5 text-primary"
                aria-hidden="true"
              />
              <h3 className="m-0 mt-3 text-base font-semibold">
                {step.title}
              </h3>
              <p className="m-0 mt-1 text-sm text-muted-foreground">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section id="recent" aria-labelledby="recent-heading">
        <div className="flex items-center justify-between gap-4">
          <h2
            id="recent-heading"
            className="m-0 text-xl font-semibold tracking-tight"
          >
            Recent projects
          </h2>
          <Button asChild variant="ghost" size="sm">
            <Link href="/analyze">New analysis</Link>
          </Button>
        </div>
        <div className="mt-4">
          <RecentProjects />
        </div>
      </section>
    </div>
  );
}
