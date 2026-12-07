import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-start gap-4 py-12">
      <p className="m-0 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        404
      </p>
      <h1 className="m-0 text-2xl font-bold tracking-tight">
        This page does not exist
      </h1>
      <p className="m-0 text-muted-foreground">
        The page you were looking for could not be found. Start a new analysis
        or return to the dashboard.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="primary">
          <Link href="/analyze">Start new analysis</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/">Back to dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
