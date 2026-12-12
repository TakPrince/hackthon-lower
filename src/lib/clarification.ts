import type { BriefDraft } from "./types";

export interface SharedQuestions {
  p: string;
  t: string;
  r?: string;
  q: Array<{ id: string; question: string }>;
}

export interface ClientAnswers {
  p: string;
  a: Record<string, string>;
}

type RecordValue = Record<string, unknown>;

function asRecord(value: unknown): RecordValue {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as RecordValue)
    : {};
}

function encode(value: unknown): string {
  const json = JSON.stringify(value);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decode(value: string | null): unknown | null {
  if (!value || value.length > 12_000) return null;
  try {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

export function encodeShare(share: SharedQuestions): string {
  return encode(share);
}

export function decodeShare(value: string | null): SharedQuestions | null {
  const raw = decode(value);
  if (!raw) return null;
  const record = asRecord(raw);
  if (typeof record.p !== "string" || typeof record.t !== "string") return null;
  if (!Array.isArray(record.q)) return null;

  const questions = record.q.slice(0, 20).map(asRecord).flatMap((item) => {
    if (typeof item.id !== "string" || typeof item.question !== "string") return [];
    return [{ id: item.id, question: item.question.slice(0, 1000) }];
  });
  return {
    p: record.p,
    t: record.t.slice(0, 300),
    r: typeof record.r === "string" ? record.r.slice(0, 800) : undefined,
    q: questions,
  };
}

export function encodeAnswers(answers: ClientAnswers): string {
  return encode(answers);
}

export function decodeAnswers(value: string | null): ClientAnswers | null {
  const raw = decode(value);
  if (!raw) return null;
  const record = asRecord(raw);
  if (typeof record.p !== "string") return null;
  const answers: Record<string, string> = {};
  for (const [id, answer] of Object.entries(asRecord(record.a)).slice(0, 20)) {
    if (typeof answer === "string" && answer.trim()) {
      answers[id] = answer.slice(0, 4000);
    }
  }
  return { p: record.p, a: answers };
}

/** Merges a client's answers into the draft; linked Unclear items become Confirmed. */
export function applyClientAnswers(
  draft: BriefDraft,
  answers: Record<string, string>
): BriefDraft {
  let requirements = draft.requirements;
  let changed = false;

  const questions = draft.questions.map((question) => {
    const answer = answers[question.id]?.trim();
    if (!answer) return question;
    changed = true;

    if (question.relatedRequirementIds.length > 0) {
      const linked = new Set(question.relatedRequirementIds);
      requirements = requirements.map((requirement) =>
        linked.has(requirement.id) && requirement.classification !== "Confirmed"
          ? {
              ...requirement,
              classification: "Confirmed" as const,
              clarificationNeeded: null,
              description: `${requirement.description} Client answer: ${answer}`,
            }
          : requirement
      );
    }

    return { ...question, answer, resolved: true };
  });

  if (!changed) return draft;

  return {
    ...draft,
    requirements,
    questions,
    updatedAt: new Date().toISOString(),
  };
}
