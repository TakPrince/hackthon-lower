import { Suspense } from "react";
import type { Metadata } from "next";

import {
  AnalyzeWorkspace,
  WorkspaceSkeleton,
} from "@/components/analysis/AnalyzeWorkspace";

export const metadata: Metadata = {
  title: "New analysis — BriefReady",
  description:
    "Paste a project request and get a structured, evidence-based brief.",
};

export default function AnalyzePage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <AnalyzeWorkspace />
    </Suspense>
  );
}
