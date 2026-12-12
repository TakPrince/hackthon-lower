"use client";

import { useState } from "react";
import { Check, GitCompare, Save, Undo2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { diffDrafts } from "@/lib/versions";
import type { BriefDraft, BriefVersion } from "@/lib/types";

export function VersionHistory({
  versions,
  draft,
  onSave,
  onApprove,
  onRestore,
}: {
  versions: BriefVersion[];
  draft: BriefDraft;
  onSave: () => void;
  onApprove: (versionId: string) => void;
  onRestore: (versionId: string) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const selectedVersion = versions.find((version) => version.id === selected);
  const changes = selectedVersion ? diffDrafts(selectedVersion.draft, draft) : [];

  return (
    <section aria-labelledby="versions-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="versions-heading"
          className="m-0 text-xl font-semibold tracking-tight"
        >
          Brief versions
        </h2>
        <Button variant="secondary" size="sm" onClick={onSave}>
          <Save className="h-4 w-4" aria-hidden="true" />
          Save current version
        </Button>
      </div>

      {versions.length === 0 ? (
        <p className="m-0 mt-2 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
          No saved versions yet. Save one before sending the brief to the client
          so you can show what changed later.
        </p>
      ) : (
        <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
          {versions.map((version) => (
            <li
              key={version.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium">{version.label}</span>
                <span className="text-xs text-muted-foreground">
                  {formatDate(version.createdAt)}
                </span>
                {version.approved ? (
                  <Badge variant="confirmed">Client approved</Badge>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setSelected(selected === version.id ? null : version.id)
                  }
                  aria-expanded={selected === version.id}
                >
                  <GitCompare className="h-4 w-4" aria-hidden="true" />
                  Compare
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onApprove(version.id)}
                  disabled={version.approved}
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Approve
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onRestore(version.id)}
                >
                  <Undo2 className="h-4 w-4" aria-hidden="true" />
                  Restore
                </Button>
              </div>
              {selected === version.id ? (
                <div className="w-full border-t border-border pt-3">
                  <p className="m-0 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Saved version → current draft
                  </p>
                  {changes.length === 0 ? (
                    <p className="m-0 mt-2 text-sm text-muted-foreground">
                      No differences.
                    </p>
                  ) : (
                    <dl className="m-0 mt-2 grid gap-2 sm:grid-cols-2">
                      {changes.map((change, index) => (
                        <div
                          key={`${change.label}-${index}`}
                          className="rounded-md bg-muted/50 px-3 py-2 text-sm"
                        >
                          <dt className="m-0 font-medium">{change.label}</dt>
                          <dd className="m-0 mt-1 text-xs text-muted-foreground">
                            <span className="line-through">{change.before}</span>
                            <span aria-hidden="true"> → </span>
                            {change.after}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
