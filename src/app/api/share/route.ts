import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { apiError } from "@/lib/api-response";
import {
  getShare,
  saveShare,
  SHARE_TOKEN_PATTERN,
} from "@/lib/client-store";
import { parseSharedQuestions } from "@/lib/clarification";

const MAX_BODY = 50_000;

export async function POST(request: NextRequest) {
  try {
    if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) {
      return apiError("PAYLOAD_TOO_LARGE", "Question list is too large.", 413);
    }
    const body: unknown = await request.json();
    const share = parseSharedQuestions(body);
    if (!share) {
      return apiError("INVALID_SHARE", "Question list is not valid.", 400);
    }
    const token = await saveShare(share);
    return NextResponse.json({ ok: true, token });
  } catch {
    return apiError("STORE_UNAVAILABLE", "Share store is unavailable.", 503, true);
  }
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token")?.trim() ?? "";
  if (!SHARE_TOKEN_PATTERN.test(token)) {
    return apiError("INVALID_TOKEN", "Share token is not valid.", 400);
  }
  try {
    const share = await getShare(token);
    if (!share) {
      return apiError("NOT_FOUND", "This link has expired.", 404);
    }
    return NextResponse.json({ ok: true, share });
  } catch {
    return apiError("STORE_UNAVAILABLE", "Share store is unavailable.", 503, true);
  }
}
