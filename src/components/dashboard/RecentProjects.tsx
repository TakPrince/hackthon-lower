"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Clock, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  PROJECTS_CHANGED_EVENT,
  deleteProject,
  listProjects,
} from "@/lib/storage";
import { useHydrated } from "@/lib/use-hydrated";
import { formatDate, truncate } from "@/lib/utils";

export function RecentProjects() {
  const hydrated = useHydrated();

  if (!hydrated) {
    return (
      <div
        className="flex flex-col gap-3"
        aria-busy="true"
        aria-label="Loading recent projects"
      >
        <div className="h-24 animate-pulse rounded-lg border border-border bg-card" />
        <div className="h-24 animate-pulse rounded-lg border border-border bg-card" />
      </div>
    );
  }

  return <ProjectsList />;
}

function ProjectsList() {
  const [projects, setProjects] = useState(() => listProjects());

  // The dashboard stays mounted across client-side navigation, so it has to
  // react to saves made on the analysis screen.
  useEffect(() => {
    const refresh = () => setProjects(listProjects());
    // The preserved instance keeps its old state when navigation restores it.
    refresh();
    window.addEventListener(PROJECTS_CHANGED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(PROJECTS_CHANGED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const handleDelete = (id: string) => {
    deleteProject(id);
    setProjects((current) => current.filter((project) => project.id !== id));
  };

  if (projects.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-card p-8 text-center">
        <p className="m-0 text-sm font-medium">No analyses yet</p>
        <p className="m-0 mt-1 text-sm text-muted-foreground">
          Start a new analysis and it will appear here for quick access.
        </p>
        <Button asChild variant="primary" className="mt-4">
          <Link href="/analyze">Start your first analysis</Link>
        </Button>
      </div>
    );
  }

  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {projects.map((project) => (
        <li
          key={project.id}
          className="rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/40"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="m-0 truncate text-base font-semibold">
                  {project.title}
                </h3>
                <Badge
                  variant={
                    project.status === "success" ? "confirmed" : "unclear"
                  }
                >
                  {project.status === "success" ? "Brief ready" : "Needs detail"}
                </Badge>
              </div>
              <p className="m-0 mt-1 line-clamp-2 text-sm text-muted-foreground">
                {truncate(project.originalRequest, 160)}
              </p>
              <p className="m-0 mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {formatDate(project.createdAt)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button asChild variant="ghost" size="sm">
                <Link href={`/analyze?project=${project.id}`}>
                  Open
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Delete ${project.title}`}
                onClick={() => handleDelete(project.id)}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
