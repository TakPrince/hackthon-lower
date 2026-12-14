import { MAX_NOTE_LENGTH } from "./constants";
import { createId } from "./utils";
import type { BriefDraft, ClientResponse } from "./types";

export interface SharedQuestions {
  p: string;
  t: string;
  r?: string;
  q: Array<{ id: string; question: string }>;
}

export interface ClientAnswers {
  p: string;
  a: Record<string, string>;
  n?: string;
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
  // Room for 20 answers plus a note in the copy-link fallback.
  if (!value || value.length > 24_000) return null;
  try {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

/**
 * Question ids become small numbers: the client's reply uses those numbers,
 * and the freelancer's browser maps them back by position. Short links, no
 * long generated ids in the URL.
 */
export function encodeShare(share: SharedQuestions): string {
  return encode({
    p: share.p,
    t: share.t.slice(0, 300),
    r: share.r?.slice(0, 300),
    q: share.q.slice(0, 20).map((item, index) => ({
      i: String(index + 1),
      x: item.question.slice(0, 1000),
    })),
  });
}

export function decodeShare(value: string | null): SharedQuestions | null {
  return parseSharedQuestions(decode(value));
}

/** Validates a share payload from either an old link or the share API. */
export function parseSharedQuestions(raw: unknown): SharedQuestions | null {
  const record = asRecord(raw);
  if (
    typeof record.p !== "string" ||
    record.p.length > 200 ||
    typeof record.t !== "string" ||
    !Array.isArray(record.q)
  ) {
    return null;
  }

  const questions = record.q.slice(0, 20).map(asRecord).flatMap((item) => {
    // Accept the older verbose links already in the wild.
    const id =
      typeof item.i === "string"
        ? item.i
        : typeof item.id === "string"
          ? item.id
          : null;
    const question =
      typeof item.x === "string"
        ? item.x
        : typeof item.question === "string"
          ? item.question
          : null;
    if (!id || !question) return [];
    return [{ id, question: question.slice(0, 1000) }];
  });
  return {
    p: record.p,
    t: record.t.slice(0, 300),
    r: typeof record.r === "string" ? record.r.slice(0, 300) : undefined,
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
  const note =
    typeof record.n === "string"
      ? record.n.trim().slice(0, MAX_NOTE_LENGTH)
      : "";
  return { p: record.p, a: answers, ...(note ? { n: note } : {}) };
}

/** Builds a ClientResponse from short-answer keys remapped to draft ids. */
export function createClientResponse(
  answers: Record<string, string>,
  draft: BriefDraft,
  note = ""
): ClientResponse {
  const mapped = remapAnswers(answers, draft);
  const answered = Object.entries(mapped).filter(
    (entry) => entry[1].trim().length > 0
  );
  const cleanNote = note.trim().slice(0, MAX_NOTE_LENGTH);
  return {
    id: createId("response"),
    receivedAt: new Date().toISOString(),
    answers: answered.map(([id]) => {
      const question = draft.questions.find((q) => q.id === id);
      return { question: question?.question ?? id, answer: mapped[id] };
    }),
    ...(cleanNote ? { note: cleanNote } : {}),
  };
}

/** Short answer keys ("1") map to the draft's question ids by position. */
export function remapAnswers(
  answers: Record<string, string>,
  draft: BriefDraft
): Record<string, string> {
  const mapped: Record<string, string> = {};
  for (const [key, value] of Object.entries(answers)) {
    const index = /^\d+$/.test(key) ? Number(key) - 1 : -1;
    if (index >= 0 && index < draft.questions.length) {
      mapped[draft.questions[index].id] = value;
    } else {
      mapped[key] = value;
    }
  }
  return mapped;
}

/** Maps the API's question/answer pairs onto draft question ids by text, then by position. */
export function answersByQuestionText(
  draft: BriefDraft,
  answers: Array<{ question: string; answer: string }>
): Record<string, string> {
  const byText = new Map(draft.questions.map((question) => [question.question, question.id]));
  const mapped: Record<string, string> = {};
  for (const [index, item] of answers.entries()) {
    const id = byText.get(item.question) ?? draft.questions[index]?.id;
    if (id && item.answer.trim()) mapped[id] = item.answer;
  }
  return mapped;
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
