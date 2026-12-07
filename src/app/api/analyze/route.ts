import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { runAnalysis } from "@/lib/analysis";
import type { ApiResponse } from "@/lib/types";

const MAX_REQUEST_LENGTH = 20_000;

function errorResponse(
  code: string,
  message: string,
  status: number,
  retryable = false
) {
  const payload: ApiResponse = {
    ok: false,
    error: { code, message, retryable },
  };
  return NextResponse.json(payload, { status });
}

export async function POST(request: NextRequest) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const originalRequest =
    body && typeof body === "object" && "originalRequest" in body
      ? (body as { originalRequest?: unknown }).originalRequest
      : undefined;

  if (originalRequest !== undefined && typeof originalRequest !== "string") {
    return errorResponse(
      "INVALID_INPUT",
      "originalRequest must be a string.",
      400
    );
  }

  const requestText = (originalRequest ?? "").trim();

  if (requestText.length > MAX_REQUEST_LENGTH) {
    return errorResponse(
      "INPUT_TOO_LONG",
      `The request must be ${MAX_REQUEST_LENGTH.toLocaleString()} characters or fewer.`,
      413
    );
  }

  try {
    const result = await runAnalysis(requestText);
    const payload: ApiResponse = { ok: true, result };
    return NextResponse.json(payload);
  } catch (error) {
    console.error("Analysis API error:", error);
    return errorResponse(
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
    version: 2,
  });
}
