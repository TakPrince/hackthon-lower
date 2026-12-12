import { Suspense } from "react";
import type { Metadata } from "next";

import { ClientQuestions } from "@/components/analysis/ClientQuestions";

export const metadata: Metadata = {
  title: "Answer questions — BriefReady",
  description: "Answer a freelancer's clarifying questions about your project.",
};

export default function ClientPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl" aria-busy="true">
          Loading questions…
        </div>
      }
    >
      <ClientQuestions />
    </Suspense>
  );
}
