import { applyScopeChecks, runAnalysis, unresolvedSummary } from "./analysis";
import type {
  Ambiguity,
  AnalysisResult,
  Brief,
  Classification,
  Evidence,
  Priority,
  Question,
  Requirement,
} from "./types";

const DEFAULT_MODEL = "minimaxai/minimax-m3.1-flash";
const ENDPOINT = "https://integrate.api.nvidia.com/v1/chat/completions";
const TIMEOUT_MS = 18_000;

const BRIEF_KEYS: Array<keyof Brief> = [
  "title",
  "projectOverview",
  "objectives",
  "confirmedDeliverables",
  "confirmedRequirements",
  "technicalConstraints",
  "timelineAndResponsibilities",
  "scopeOfWork",
  "unresolvedRequirements",
];

const CLASSIFICATIONS: Classification[] = ["Confirmed", "Unclear", "Missing"];
const PRIORITIES: Priority[] = ["high", "medium", "low"];

type RecordValue = Record<string, unknown>;

function asRecord(value: unknown): RecordValue {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as RecordValue)
    : {};
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}

function asStrings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function asClassification(value: unknown): Classification {
  return CLASSIFICATIONS.includes(value as Classification)
    ? (value as Classification)
    : "Unclear";
}

function asPriority(value: unknown): Priority {
  return PRIORITIES.includes(value as Priority) ? (value as Priority) : "medium";
}

/**
 * Turns a reported quote into exact offsets in the original request. A quote
 * that is not present is dropped and the caller downgrades the classification,
 * so the model can never invent evidence.
 */
function toEvidence(quote: string, request: string): Evidence[] {
  if (quote.length === 0) return [];
  let start = request.indexOf(quote);
  let actual = quote;
  if (start < 0) {
    // Models often change the case of a quote; the request still contains it.
    const found = request.toLowerCase().indexOf(quote.toLowerCase());
    if (found >= 0) {
      start = found;
      actual = request.slice(found, found + quote.length);
    }
  }
  if (start < 0) return [];
  return [{ quote: actual, start, end: start + quote.length }];
}

function stripFences(content: string): string {
  const trimmed = content.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1] : trimmed;
}

/**
 * Pure validator: converts a model JSON object into the app's AnalysisResult.
 * The rule-engine result supplies the deterministic checklist and any brief
 * field the model did not provide.
 */
export function parseModelResponse(
  raw: unknown,
  request: string,
  base: AnalysisResult
): AnalysisResult | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;

  const data = asRecord(raw);
  if (!Array.isArray(data.requirements) && !Array.isArray(data.brief)) {
    return null;
  }

  const requirements: Requirement[] = [];
  for (const item of (Array.isArray(data.requirements) ? data.requirements : []).slice(0, 30)) {
    const record = asRecord(item);
    const title = asString(record.title);
    if (!title) continue;

    const quote = asString(record.quote);
    const rawClassification = asClassification(record.classification);
    const evidence = toEvidence(quote, request);
    // Unverifiable claims do not get to stay Confirmed.
    const classification =
      quote.length > 0 && evidence.length === 0 && rawClassification === "Confirmed"
        ? "Unclear"
        : rawClassification;

    requirements.push({
      id: `req${requirements.length + 1}`,
      kind: asString(record.kind, "feature") || "feature",
      classification,
      title,
      description: asString(record.description, title),
      evidence,
      clarificationNeeded:
        typeof record.clarificationNeeded === "string"
          ? record.clarificationNeeded.trim() || null
          : null,
      impactAreas: asStrings(record.impactAreas).slice(0, 6),
    });
  }

  // A model describing what was said will not report gaps. The rule engine
  // does, so keep its Missing items; otherwise the Missing count disagrees
  // with the unresolved items in the brief.
  const seenTitles = new Set(requirements.map((item) => item.title.toLowerCase()));
  for (const gap of base.requirements) {
    if (gap.classification !== "Missing") continue;
    const key = gap.title.toLowerCase();
    if (seenTitles.has(key)) continue;
    requirements.push({
      ...gap,
      id: `req${requirements.length + 1}`,
      evidence: gap.evidence.map((item) => ({ ...item })),
      impactAreas: [...gap.impactAreas],
    });
    seenTitles.add(key);
  }

  const ambiguities: Ambiguity[] = [];
  for (const item of (Array.isArray(data.ambiguities) ? data.ambiguities : []).slice(0, 12)) {
    const record = asRecord(item);
    const term = asString(record.term);
    if (!term) continue;
    const evidence = toEvidence(asString(record.quote), request)[0];
    // An ambiguity without a traceable quote is not reported.
    if (!evidence) continue;
    ambiguities.push({
      id: `amb${ambiguities.length + 1}`,
      term,
      evidence,
      explanation: asString(record.explanation, `The term "${term}" is open to interpretation.`),
      clarificationNeeded: asString(
        record.clarificationNeeded,
        `What exactly do you mean by "${term}"?`
      ),
    });
  }

  const brief: Brief = { ...base.brief };
  const modelBrief = asRecord(data.brief);
  for (const key of BRIEF_KEYS) {
    const value = asString(modelBrief[key]);
    if (value) brief[key] = value;
  }
  if (!asString(modelBrief.title)) brief.title = base.brief.title;

  // The brief text must describe the same unresolved items the counts use;
  // the rule-engine copy can name items the model classified differently.
  brief.unresolvedRequirements = unresolvedSummary(requirements);

  const titleToId = new Map(
    requirements.map((requirement) => [requirement.title.toLowerCase(), requirement.id])
  );

  const questions: Question[] = [];
  for (const item of (Array.isArray(data.questions) ? data.questions : []).slice(0, 12)) {
    const record = asRecord(item);
    const question = asString(record.question);
    if (!question) continue;

    const related = asStrings(record.relatedRequirements)
      .map((title) => titleToId.get(title.toLowerCase()))
      .filter((id): id is string => Boolean(id));
    const relatedIds = Array.from(
      new Set([...related, ...asStrings(record.relatedRequirementIds)])
    ).filter((id) => requirements.some((requirement) => requirement.id === id));

    questions.push({
      id: `q${questions.length + 1}`,
      question,
      priority: asPriority(record.priority),
      rationale: asString(record.rationale, "This affects the brief."),
      impactAreas: asStrings(record.impactAreas).slice(0, 6),
      relatedRequirementIds: relatedIds,
      evidence: toEvidence(asString(record.quote), request),
    });
  }

  return applyScopeChecks({
    status: requirements.length > 0 ? "success" : "insufficient_information",
    originalRequest: request,
    requirements,
    ambiguities,
    brief,
    checklist: base.checklist,
    questions,
  });
}

/** Calls the configured model. Returns null on every failure so rules take over. */
export async function runModelAnalysis(
  request: string
): Promise<AnalysisResult | null> {
  const key =
    process.env.NVIDIA_API ??
    process.env["NVIDIA-API"] ??
    process.env["NVIDI-API"];
  if (!key) return null;

  const model = process.env.NVIDIA_MODEL ?? DEFAULT_MODEL;
  const base = await runAnalysis(request);

  const prompt = `Extract requirements from a client request. Return ONLY minified JSON, no markdown:
{"requirements":[{"title":"...","quote":"...","classification":"Confirmed","description":"..."}],"ambiguities":[{"term":"...","quote":"...","explanation":"..."}],"questions":[{"question":"...","priority":"high","rationale":"..."}]}
"quote" must be copied exactly from the request or be empty. Do not invent facts. Max 8 requirements, 4 questions.`;

  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 1500,
        messages: [
          { role: "system", content: prompt },
          {
            role: "user",
            content: `Client request (quoted):\n${JSON.stringify(request)}`,
          },
        ],
      }),
    });

    if (!response.ok) return null;
    const payload = (await response.json()) as RecordValue;
    const choices = payload.choices;
    if (!Array.isArray(choices) || choices.length === 0) return null;
    const content = asRecord(choices[0]).message;
    const text = asRecord(content).content;
    if (typeof text !== "string") return null;

    return parseModelResponse(JSON.parse(stripFences(text)), request, base);
  } catch {
    // A slow, throttled or malformed model call must never block the app.
    return null;
  }
}
