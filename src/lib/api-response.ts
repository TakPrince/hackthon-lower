import { NextResponse } from "next/server";

/** One error shape for every route: read `ok` first, then `error.code`. */
export function apiError(
  code: string,
  message: string,
  status: number,
  retryable = false
) {
  return NextResponse.json(
    { ok: false, error: { code, message, retryable } },
    { status }
  );
}
