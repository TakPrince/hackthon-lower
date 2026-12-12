"use client";

import { useState } from "react";
import { Check, Copy, Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { resultToFileName, resultToMarkdown } from "@/lib/export";
import type { AnalysisResult, BriefDraft } from "@/lib/types";

export function ExportButtons({
  result,
  draft,
}: {
  result: AnalysisResult;
  draft?: BriefDraft;
}) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCopy = async () => {
    setError(null);
    try {
      await navigator.clipboard.writeText(resultToMarkdown(result, draft));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy to the clipboard. Try downloading instead.");
    }
  };

  const handleDownload = () => {
    setError(null);
    const blob = new Blob([resultToMarkdown(result, draft)], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = resultToFileName(result, draft);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={handleCopy}>
          {copied ? (
            <Check className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Copy className="h-4 w-4" aria-hidden="true" />
          )}
          {copied ? "Copied" : "Copy brief"}
        </Button>
        <Button variant="secondary" size="sm" onClick={handleDownload}>
          <Download className="h-4 w-4" aria-hidden="true" />
          Download .md
        </Button>
      </div>
      <span aria-live="polite" className="text-xs text-danger">
        {error ?? ""}
      </span>
    </div>
  );
}
