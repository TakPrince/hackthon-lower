import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { apiError } from "@/lib/api-response";
import { addResponse, getResponses } from "@/lib/client-store";
import { MAX_NOTE_LENGTH } from "@/lib/constants";
import { createId } from "@/lib/utils";

const MAX_PROJECT_ID = 200;
const MAX_ANSWERS = 20;
const MAX_TEXT = 4_000;

function isAnswerItem(value: unknown): value is { question: string; answer: string } {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.question === "string" &&
    item.question.length <= MAX_TEXT &&
    typeof item.answer === "string" &&
    item.answer.length <= MAX_TEXT
  );
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const projectId = typeof record.projectId === "string" ? record.projectId.trim() : "";
  if (!projectId || projectId.length > MAX_PROJECT_ID) {
    return apiError("INVALID_PROJECT", "A valid project id is required.", 400);
  }
  const answers = Array.isArray(record.answers) ? record.answers : null;
  const note =
    typeof record.note === "string"
      ? record.note.trim().slice(0, MAX_NOTE_LENGTH)
      : "";
  if (!answers || answers.length > MAX_ANSWERS) {
    return apiError("INVALID_ANSWERS", "Send at most 20 answers.", 400);
  }
  if (!answers.every(isAnswerItem)) {
    return apiError("INVALID_ANSWERS", "Each answer needs question and answer text.", 400);
  }
  if (answers.length === 0 && !note) {
    return apiError("INVALID_ANSWERS", "Send at least one answer or a note.", 400);
  }

  const response = {
    id: createId("response"),
    receivedAt: new Date().toISOString(),
    answers: (answers as Array<{ question: string; answer: string }>).map((a) => ({
      question: a.question.slice(0, MAX_TEXT),
      answer: a.answer.slice(0, MAX_TEXT),
    })),
    ...(note ? { note } : {}),
  };

  try {
    const responses = await addResponse(projectId, response);
    return NextResponse.json({ ok: true, responses });
  } catch {
    return apiError("STORE_UNAVAILABLE", "Answer store is unavailable.", 503, true);
  }
}

export async function GET(request: NextRequest) {
  const projectId = request.nextUrl.searchParams.get("projectId")?.trim() ?? "";
  if (!projectId || projectId.length > MAX_PROJECT_ID) {
    return apiError("INVALID_PROJECT", "A valid project id is required.", 400);
  }

  try {
    const responses = await getResponses(projectId);
    return NextResponse.json({ ok: true, responses });
  } catch {
    return apiError("STORE_UNAVAILABLE", "Answer store is unavailable.", 503, true);
  }
}
