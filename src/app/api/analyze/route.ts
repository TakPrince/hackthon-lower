import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { runAnalysis } from "@/lib/analysis";
import { apiError } from "@/lib/api-response";
import { MAX_REQUEST_LENGTH } from "@/lib/constants";
import { runModelAnalysis } from "@/lib/model";
import type { ApiResponse } from "@/lib/types";

// A model call can take up to 18s; the default function limit can be shorter.
export const maxDuration = 30;

export async function POST(request: NextRequest) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const originalRequest =
    body && typeof body === "object" && "originalRequest" in body
      ? (body as { originalRequest?: unknown }).originalRequest
      : undefined;

  if (originalRequest !== undefined && typeof originalRequest !== "string") {
    return apiError(
      "INVALID_INPUT",
      "originalRequest must be a string.",
      400
    );
  }

  const requestText = (originalRequest ?? "").trim();

  if (requestText.length > MAX_REQUEST_LENGTH) {
    return apiError(
      "INPUT_TOO_LONG",
      `The request must be ${MAX_REQUEST_LENGTH.toLocaleString()} characters or fewer.`,
      413
    );
  }

  try {
    const modelResult =
      requestText.length > 0 ? await runModelAnalysis(requestText) : null;
    const result = modelResult ?? (await runAnalysis(requestText));
    const payload: ApiResponse = {
      ok: true,
      result,
      source: modelResult ? "model" : "rules",
    };
    return NextResponse.json(payload);
  } catch (error) {
    console.error("Analysis API error:", error);
    return apiError(
      "INTERNAL_ERROR",
      "Analysis failed. Please try again.",
      500,
      true
    );
  }
}

export async function GET() {
  return NextResponse.json({
    status: "ok",
    message: "BriefReady analysis API is running",
    version: 3,
  });
}
