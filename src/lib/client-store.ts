import { Redis } from "@upstash/redis";

import { MAX_RESPONSES } from "./constants";
import { createId } from "./utils";
import { parseSharedQuestions, type SharedQuestions } from "./clarification";
import type { ClientResponse } from "./types";

const KEY_PREFIX = "briefready:answers:";
const SHARE_PREFIX = "briefready:share:";
const SHARE_TTL = 60 * 60 * 24 * 30;

/** Low-cost, high-entropy token used in client-facing links. */
export const SHARE_TOKEN_PATTERN = /^[a-z0-9]{12}$/;

// shortcut: without KV credentials (local dev, tests) answers and shares live
// in this process only; add KV_REST_API_URL and KV_REST_API_TOKEN for shared
// storage across serverless instances.
const memory = new Map<string, ClientResponse[]>();
const memoryShares = new Map<
  string,
  { share: SharedQuestions; expiresAt: number }
>();

function redis(): Redis | null {
  const url =
    process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token =
    process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? new Redis({ url, token }) : null;
}

export async function getResponses(projectId: string): Promise<ClientResponse[]> {
  const key = `${KEY_PREFIX}${projectId}`;
  const client = redis();
  if (client) {
    const value = await client.get<ClientResponse[]>(key);
    return Array.isArray(value) ? value.slice(-MAX_RESPONSES) : [];
  }
  return memory.get(key) ?? [];
}

export async function addResponse(
  projectId: string,
  response: ClientResponse
): Promise<ClientResponse[]> {
  const key = `${KEY_PREFIX}${projectId}`;
  const client = redis();
  if (client) {
    const current = await getResponses(projectId);
    const next = [...current, response].slice(-MAX_RESPONSES);
    await client.set(key, next);
    return next;
  }
  const next = [...(memory.get(key) ?? []), response].slice(-MAX_RESPONSES);
  memory.set(key, next);
  return next;
}

/** Stores a share payload under a random token so the URL carries no project data. */
export async function saveShare(share: SharedQuestions): Promise<string> {
  const token = createId("").replace(/[^a-z0-9]/g, "").slice(0, 12);
  const key = `${SHARE_PREFIX}${token}`;
  const client = redis();
  if (client) {
    await client.set(key, share, { ex: SHARE_TTL });
  } else {
    memoryShares.set(key, {
      share,
      expiresAt: Date.now() + SHARE_TTL * 1000,
    });
  }
  return token;
}

export async function getShare(token: string): Promise<SharedQuestions | null> {
  if (!SHARE_TOKEN_PATTERN.test(token)) return null;
  const key = `${SHARE_PREFIX}${token}`;
  const client = redis();
  if (client) {
    const value = await client.get<unknown>(key);
    return parseSharedQuestions(value);
  }
  const entry = memoryShares.get(key);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    memoryShares.delete(key);
    return null;
  }
  return entry.share;
}
