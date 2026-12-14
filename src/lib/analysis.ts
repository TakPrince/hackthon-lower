import type {
  Ambiguity,
  AnalysisResult,
  Brief,
  ChecklistItem,
  Classification,
  Evidence,
  Question,
  Requirement,
} from "./types";

/* -------------------------------------------------------------------------- */
/* Text helpers                                                               */
/* -------------------------------------------------------------------------- */

interface Span {
  quote: string;
  start: number;
  end: number;
}

function findSpan(text: string, pattern: RegExp): Span | null {
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  const re = new RegExp(pattern.source, flags);
  const match = re.exec(text);
  if (!match || match.index === undefined) return null;
  return {
    quote: match[0],
    start: match.index,
    end: match.index + match[0].length,
  };
}

function findAllSpans(text: string, pattern: RegExp): Span[] {
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  const re = new RegExp(pattern.source, flags);
  const spans: Span[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    spans.push({
      quote: match[0],
      start: match.index,
      end: match.index + match[0].length,
    });
    if (match[0].length === 0) re.lastIndex += 1;
  }
  return spans;
}

function overlaps(a: Span, b: Span): boolean {
  return a.start < b.end && b.start < a.end;
}

const NEGATION =
  /\b(?:no|not|without|never|don'?t|doesn'?t|isn'?t|cannot|can'?t|except)\b/i;
const SCOPE_VERB =
  /\b(?:add|include|support|allow|need|require|integrat\w*|must|should|want|let)\b/i;

/**
 * Flags contradictions and scope the rules did not recognise. Runs on the rule
 * result and again on the model result, always from the request itself, so a
 * model key cannot drop these findings.
 */
export function applyScopeChecks(result: AnalysisResult): AnalysisResult {
  const text = result.originalRequest;
  const requirements = result.requirements.map((item) => ({
    ...item,
    evidence: [...item.evidence],
    impactAreas: [...item.impactAreas],
  }));
  const questions = result.questions.map((item) => ({
    ...item,
    relatedRequirementIds: [...item.relatedRequirementIds],
    evidence: [...item.evidence],
  }));
  const consumed: Span[] = [
    ...requirements.flatMap((item) => item.evidence),
    ...result.ambiguities.map((item) => item.evidence),
  ];
  const seen = new Set([
    ...requirements.map((item) => `${item.title.toLowerCase()}|${item.evidence[0]?.quote ?? ""}`),
    ...questions.map((item) => item.question.trim().toLowerCase()),
  ]);
  let itemCount = 0;

  const ask = (
    id: string,
    question: string,
    rationale: string,
    spans: Span[]
  ) => {
    const key = question.trim().toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    questions.push({
      id: `qs${questions.length + 1}`,
      question,
      priority: "high",
      rationale,
      impactAreas: ["scope", "implementation"],
      relatedRequirementIds: [id],
      evidence: spans.map((span) => ({
        quote: span.quote,
        start: span.start,
        end: span.end,
      })),
    });
  };

  const add = (
    title: string,
    description: string,
    spans: Span[],
    question: string,
    rationale: string
  ) => {
    const key = `${title.toLowerCase()}|${spans[0]?.quote ?? ""}`;
    if (seen.has(key) || seen.has(question.trim().toLowerCase())) return;
    seen.add(key);
    itemCount += 1;
    const id = `scope${itemCount}`;
    requirements.push({
      id,
      kind: "scope",
      classification: "Unclear",
      title,
      description,
      evidence: spans.map((span) => ({
        quote: span.quote,
        start: span.start,
        end: span.end,
      })),
      clarificationNeeded: question,
      impactAreas: ["scope", "implementation"],
    });
    ask(id, question, rationale, spans);
  };

  /* A feature said to be excluded must not stay Confirmed. */
  for (const feature of FEATURES) {
    const spans = findAllSpans(text, feature.pattern);
    if (spans.length === 0) continue;
    const negated = spans.map((span) => {
      const before = text.slice(Math.max(0, span.start - 30), span.start);
      const boundary = Math.max(
        before.lastIndexOf("."),
        before.lastIndexOf(";"),
        before.lastIndexOf("\n")
      );
      return NEGATION.test(boundary < 0 ? before : before.slice(boundary + 1));
    });
    const excluded = spans.filter((_, index) => negated[index]);
    const included = spans.filter((_, index) => !negated[index]);
    const target = requirements.find(
      (item) => item.kind === "feature" && item.title === feature.title
    );

    if (included.length === 0) {
      const question = `Should ${feature.title.toLowerCase()} be included or left out?`;
      if (target) {
        if (target.classification !== "Unclear") {
          target.classification = "Unclear";
          target.description = `The request says "${excluded[0].quote}", which appears to exclude this feature.`;
        }
        target.clarificationNeeded = question;
        ask(target.id, question, "The request appears to exclude this feature.", [excluded[0]]);
      }
      continue;
    }
    if (excluded.length === 0) continue;

    add(
      `Conflicting scope: ${feature.title}`,
      `The request both excludes "${excluded[0].quote}" and requires "${included[0].quote}".`,
      [excluded[0], included[0]],
      `The request both excludes and requires ${feature.title.toLowerCase()}. Which is correct?`,
      "Both sides of the contradiction were quoted from the request."
    );
  }

  /* Two different page counts cannot both be delivered. */
  // shortcut: page counts only; add budget/deadline conflicts when requests start quoting two of them.
  const pageSpans = findAllSpans(text, NUMBER_PAGES);
  const pageNumbers = new Set(
    pageSpans.map((span) => span.quote.match(/\d+/)?.[0]).filter((value): value is string => Boolean(value))
  );
  if (pageNumbers.size > 1) {
    add(
      "Conflicting scope: Pages",
      `The request mentions ${[...pageNumbers].join(" and ")} pages.`,
      pageSpans.slice(0, 2),
      `The request mentions ${[...pageNumbers].join(" and ")} pages. Which is correct?`,
      "Two different page counts were quoted from the request."
    );
  }

  /* Requirement-shaped clauses the rules never matched are work, not noise. */
  let unrecognised = 0;
  let cursor = 0;
  for (const raw of text.split(/[.;\n]/)) {
    const lead = raw.length - raw.trimStart().length;
    const clause = raw.trim();
    const span: Span = {
      quote: clause,
      start: cursor + lead,
      end: cursor + lead + clause.length,
    };
    cursor += raw.length + 1;
    if (unrecognised >= 3) break;
    if (clause.split(/\s+/).filter(Boolean).length < 4) continue;
    if (!SCOPE_VERB.test(clause)) continue;
    if (consumed.some((item) => overlaps(span, item))) continue;
    add(
      `Unrecognised scope: ${clause.slice(0, 60)}`,
      `The request says "${clause}", but no analysis rule recognised this work.`,
      [span],
      `Is "${clause}" in scope for this project?`,
      "This clause was not matched by any existing analysis rule."
    );
    consumed.push(span);
    unrecognised += 1;
  }

  // The checklist was built before these items existed; keep its scope row honest.
  const checklist = result.checklist.map((item) => {
    if (
      item.title === "Scope and deliverables defined" &&
      requirements.some(
        (entry) =>
          (entry.kind === "feature" ||
            entry.kind === "pages" ||
            entry.kind === "scope") &&
          entry.classification === "Unclear"
      )
    ) {
      return {
        ...item,
        status: "needs_confirmation" as const,
        classification: "Unclear" as const,
      };
    }
    return item;
  });

  return {
    ...result,
    requirements,
    questions,
    checklist,
    brief: {
      ...result.brief,
      unresolvedRequirements: unresolvedSummary(requirements),
    },
  };
}

function capitalize(value: string): string {
  if (value.length === 0) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function joinList(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function cleanDeadline(quote: string): string {
  const cleaned = quote
    .replace(/^(?:by|before|due(?:\s+on)?|on|until|no later than)\s+/i, "")
    .replace(/[.,;!?]+$/, "")
    .trim();
  return cleaned.length > 0 ? cleaned : quote;
}

/** One wording for unresolved items in both rules and model mode. */
export function unresolvedSummary(requirements: Requirement[]): string {
  const missing = requirements.filter(
    (item) => item.classification === "Missing"
  );
  const unclear = requirements.filter(
    (item) => item.classification === "Unclear"
  );
  const parts: string[] = [];
  if (missing.length > 0) parts.push(`Missing: ${joinList(missing.map((item) => item.title))}.`);
  if (unclear.length > 0) {
    parts.push(`Needs confirmation: ${joinList(unclear.map((item) => item.title))}.`);
  }
  return parts.length > 0
    ? parts.join(" ")
    : "No unresolved requirements were identified in the request.";
}

/* -------------------------------------------------------------------------- */
/* Detection rules                                                            */
/* -------------------------------------------------------------------------- */

interface ProjectTypeRule {
  key: string;
  label: string;
  patterns: RegExp[];
  impactAreas: string[];
}

const PROJECT_TYPES: ProjectTypeRule[] = [
  {
    key: "ecommerce",
    label: "E-Commerce Website",
    patterns: [
      /\be-?commerce\b/i,
      /\bonline store\b/i,
      /\bonline shop\b/i,
      /\bshop(?:ping)?\s+(?:site|website|platform)\b/i,
    ],
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "portfolio",
    label: "Portfolio Website",
    patterns: [/\bportfolio\b/i],
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "landing",
    label: "Landing Page",
    patterns: [/\blanding\s+page\b/i, /\blanding\b/i],
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "dashboard",
    label: "Dashboard",
    patterns: [/\bdashboard\b/i, /\badmin\s+panel\b/i],
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "mobile",
    label: "Mobile App",
    patterns: [/\bmobile\s+app\b/i, /\bios\s+app\b/i, /\bandroid\s+app\b/i],
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "webapp",
    label: "Web Application",
    patterns: [/\bweb\s+app(?:lication)?\b/i, /\bsaas\b/i],
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "api",
    label: "API",
    patterns: [/\bapi\b/i, /\bbackend\b/i, /\bmicroservice/i],
    impactAreas: ["implementation"],
  },
  {
    key: "game",
    label: "Game",
    patterns: [/\bgame\b/i],
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "blog",
    label: "Blog",
    patterns: [/\bblog\b/i],
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "website",
    label: "Website",
    patterns: [/\bwebsite\b/i, /\bweb\s+site\b/i, /\bsite\b/i],
    impactAreas: ["scope", "implementation"],
  },
];

interface TechRule {
  label: string;
  pattern: RegExp;
}

const TECHNOLOGIES: TechRule[] = [
  { label: "Next.js", pattern: /\bnext\.?js\b/i },
  { label: "React", pattern: /\breact(?:\.js)?\b/i },
  { label: "Tailwind CSS", pattern: /\btailwind(?:\s+css)?\b/i },
  { label: "TypeScript", pattern: /\btypescript\b/i },
  { label: "JavaScript", pattern: /\bjavascript\b/i },
  { label: "Vue", pattern: /\bvue(?:\.js)?\b/i },
  { label: "Nuxt", pattern: /\bnuxt\b/i },
  { label: "Angular", pattern: /\bangular\b/i },
  { label: "Svelte", pattern: /\bsvelte(?:kit)?\b/i },
  { label: "Node.js", pattern: /\bnode(?:\.js)?\b/i },
  { label: "Express", pattern: /\bexpress(?:\.js)?\b/i },
  { label: "NestJS", pattern: /\bnest(?:\.js)?\b/i },
  { label: "Django", pattern: /\bdjango\b/i },
  { label: "Flask", pattern: /\bflask\b/i },
  { label: "Laravel", pattern: /\blaravel\b/i },
  { label: "PHP", pattern: /\bphp\b/i },
  { label: "WordPress", pattern: /\bwordpress\b/i },
  { label: "Python", pattern: /\bpython\b/i },
  { label: "Ruby on Rails", pattern: /\bruby\s+on\s+rails\b/i },
  { label: "PostgreSQL", pattern: /\bpostgres(?:ql)?\b/i },
  { label: "MySQL", pattern: /\bmysql\b/i },
  { label: "MongoDB", pattern: /\bmongodb\b/i },
  { label: "Firebase", pattern: /\bfirebase\b/i },
  { label: "Supabase", pattern: /\bsupabase\b/i },
  { label: "Prisma", pattern: /\bprisma\b/i },
];

interface FeatureRule {
  key: string;
  title: string;
  description: string;
  pattern: RegExp;
  impactAreas: string[];
}

const FEATURES: FeatureRule[] = [
  {
    key: "product_search",
    title: "Product search",
    description: "Users can search the product catalogue.",
    pattern: /\bproduct\s+search\b/i,
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "search",
    title: "Search",
    description: "Search functionality is required.",
    pattern: /\bsearch\b/i,
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "login",
    title: "User login",
    description: "Users need to sign in with an account.",
    pattern: /\b(?:user\s+login|login|log\s+in|sign\s+in|signin|authentication|auth)\b/i,
    impactAreas: ["scope", "implementation", "security"],
  },
  {
    key: "payment",
    title: "Payment integration",
    description: "The product must accept online payments.",
    pattern: /\b(?:payment\s+integration|payment\s+gateway|payments?|checkout)\b/i,
    impactAreas: ["scope", "cost", "implementation"],
  },
  {
    key: "cart",
    title: "Shopping cart",
    description: "Users can add products to a cart before checkout.",
    pattern: /\b(?:shopping\s+cart|cart)\b/i,
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "registration",
    title: "User registration",
    description: "Users can create accounts.",
    pattern: /\b(?:user\s+accounts?|registration|sign\s+up|signup)\b/i,
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "admin",
    title: "Admin dashboard",
    description: "An administrative area is required.",
    pattern: /\badmin(?:istrator)?(?:\s+(?:panel|dashboard|area))?\b/i,
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "user_management",
    title: "User management",
    description: "An administrator can manage user accounts.",
    pattern: /\buser\s+management\b/i,
    impactAreas: ["scope", "implementation", "security"],
  },
  {
    key: "roles",
    title: "Role permissions",
    description: "Access is controlled by user roles or permissions.",
    pattern:
      /\brole(?:-|\s+)based\s+access\b|\brole\s+permissions?\b|\buser\s+roles?\b/i,
    impactAreas: ["scope", "implementation", "security"],
  },
  {
    key: "data_export",
    title: "Data export",
    description: "Data can be exported for use outside the product.",
    pattern: /\bcsv\b|\bexports?\b/i,
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "notifications",
    title: "Notifications",
    description: "Users should receive notifications.",
    pattern: /\bnotifications?\b/i,
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "uploads",
    title: "File uploads",
    description: "Users can upload files.",
    pattern: /\b(?:file\s+uploads?|upload(?:s|ing)?\s+files?|uploads?)\b/i,
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "chat",
    title: "Messaging",
    description: "Users can exchange messages.",
    pattern: /\b(?:chat|messaging|direct\s+messages?)\b/i,
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "reviews",
    title: "Reviews",
    description: "Users can leave reviews or ratings.",
    pattern: /\b(?:reviews?|ratings?)\b/i,
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "wishlist",
    title: "Wishlist",
    description: "Users can save items to a wishlist.",
    pattern: /\bwishlist\b/i,
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "filters",
    title: "Filters",
    description: "Users can filter listings.",
    pattern: /\bfilters?\b/i,
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "analytics",
    title: "Analytics",
    description: "Usage analytics are required.",
    pattern: /\banalytics\b/i,
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "dark_mode",
    title: "Dark mode",
    description: "A dark theme is required.",
    pattern: /\bdark\s+mode\b/i,
    impactAreas: ["implementation"],
  },
  {
    key: "i18n",
    title: "Multilingual support",
    description: "The product must support multiple languages.",
    pattern: /\b(?:multilingual|multi-language|i18n|translations?)\b/i,
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "contact_form",
    title: "Contact form",
    description: "Visitors can send enquiries through a form.",
    pattern: /\bcontact\s+form\b/i,
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "newsletter",
    title: "Newsletter",
    description: "Visitors can subscribe to a newsletter.",
    pattern: /\bnewsletter\b/i,
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "booking",
    title: "Booking",
    description: "Users can make bookings or reservations.",
    pattern: /\b(?:booking|appointments?|reservations?)\b/i,
    impactAreas: ["scope", "implementation"],
  },
  {
    key: "maps",
    title: "Maps",
    description: "Map or location features are required.",
    pattern: /\b(?:google\s+maps?|maps?|location\s+search)\b/i,
    impactAreas: ["scope", "implementation"],
  },
];

const PAGE_NAMES = [
  "home",
  "about",
  "projects",
  "blog",
  "contact",
  "services",
  "pricing",
  "faq",
  "gallery",
  "portfolio",
  "shop",
  "cart",
  "checkout",
  "dashboard",
  "login",
  "signup",
  "register",
  "terms",
  "privacy",
  "settings",
  "profile",
  "portal",
];

const PAGE_NAME_PATTERN = new RegExp(
  `\\b(?:${PAGE_NAMES.join("|")})\\b`,
  "gi"
);

interface VagueTermRule {
  term: string;
  pattern: RegExp;
  explanation: string;
  clarification: string;
  design: boolean;
}

const VAGUE_TERMS: VagueTermRule[] = [
  {
    term: "modern",
    pattern: /\bmodern\b/i,
    explanation:
      "'Modern' is subjective and does not define a visual style, interaction standard, or reference product.",
    clarification:
      "What does 'modern' mean here? Share a reference site, style direction, or specific visual requirements.",
    design: true,
  },
  {
    term: "simple",
    pattern: /\bsimple\b/i,
    explanation:
      "'Simple' is ambiguous: it could mean minimal visuals, fewer features, or an easier flow.",
    clarification:
      "What does 'simple' mean for this project: minimal visuals, reduced features, or a simpler user flow?",
    design: true,
  },
  {
    term: "clean",
    pattern: /\bclean\b/i,
    explanation:
      "'Clean' does not specify layout, typography, colour, or content requirements.",
    clarification:
      "What does a 'clean' design mean to you? Provide references or describe the desired layout.",
    design: true,
  },
  {
    term: "minimal",
    pattern: /\bminimal(?:ist)?\b/i,
    explanation:
      "'Minimal' needs a concrete definition of what should be removed or emphasised.",
    clarification:
      "What should be minimised: visual elements, features, content, or something else?",
    design: true,
  },
  {
    term: "professional",
    pattern: /\bprofessional\b/i,
    explanation:
      "'Professional' is subjective and does not define tone, branding, or quality criteria.",
    clarification:
      "What does a 'professional' look and feel mean for this audience? Share references.",
    design: true,
  },
  {
    term: "nice",
    pattern: /\bnice\b/i,
    explanation:
      "'Nice' is subjective and cannot be verified without concrete acceptance criteria.",
    clarification:
      "What specific qualities should make the result 'nice'? Describe or share examples.",
    design: true,
  },
  {
    term: "better",
    pattern: /\bbetter\b/i,
    explanation:
      "'Better' has no baseline, so improvement cannot be measured or scoped.",
    clarification:
      "What is the current baseline, and which specific outcomes would count as 'better'?",
    design: false,
  },
  {
    term: "fast",
    pattern: /\bfast\b/i,
    explanation:
      "'Fast' is not a measurable performance target.",
    clarification:
      "What performance target is required (for example, load time, response time, or throughput)?",
    design: false,
  },
  {
    term: "scalable",
    pattern: /\bscalable\b/i,
    explanation:
      "'Scalable' needs expected load, growth, and architecture constraints.",
    clarification:
      "What usage growth and load should the solution support?",
    design: false,
  },
  {
    term: "user-friendly",
    pattern: /\buser[-\s]friendly\b/i,
    explanation:
      "'User-friendly' is subjective without target users and usability criteria.",
    clarification:
      "Who are the target users, and what usability outcomes matter most?",
    design: true,
  },
];

const EXPLICIT_DEADLINE =
  /\b(?:by|before|due(?:\s+on)?|on|until|no\s+later\s+than)\s+((?:mon|tue|wed|thu|fri|sat|sun)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s*\d{4})?|\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:,?\s*\d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4})/i;

// A client often writes "finish 20 December 2026" with no "by"/"on" prefix.
const BARE_DATE =
  /\b(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s*\d{4})?|\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:,?\s*\d{4})?|\d{4}-\d{2}-\d{2})/i;

const RELATIVE_DEADLINE =
  /\b(?:in|within)\s+(?:a|an|\d+)\s+(?:day|week|month|year)s?\b|\bnext\s+(?:week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\bend\s+of\s+(?:the\s+)?(?:week|month|quarter|year)\b/i;

const VAGUE_DEADLINE =
  /\b(?:quickly|asap|as\s+soon\s+as\s+possible|soon|urgent(?:ly)?|immediately|right\s+away|fast)\b/i;

const PAYMENT_PROVIDER =
  /\b(?:stripe|paypal|square|braintree|razorpay|adyen|worldpay)\b/i;

const NUMBER_PAGES = /\b(\d+)[-\s]pages?\b/i;

const ACTION_VERB =
  /\b(?:build|create|design|develop|make|add|implement|redesign|launch|deliver|improve|fix|convert|migrate)\b/i;

/* -------------------------------------------------------------------------- */
/* Insufficient information response                                          */
/* -------------------------------------------------------------------------- */

function insufficientInformation(originalRequest: string): AnalysisResult {
  const questions: Question[] = [
    {
      id: "q1",
      question: "What specifically should be created or improved?",
      priority: "high",
      rationale:
        "The request does not name a concrete product, feature, or outcome.",
      impactAreas: ["scope"],
      relatedRequirementIds: [],
      evidence: [],
    },
    {
      id: "q2",
      question: "What is the current situation or baseline?",
      priority: "high",
      rationale: "Without a baseline, improvements cannot be defined.",
      impactAreas: ["scope"],
      relatedRequirementIds: [],
      evidence: [],
    },
    {
      id: "q3",
      question: "Who will use or benefit from the project?",
      priority: "medium",
      rationale: "Identifying users shapes scope and priorities.",
      impactAreas: ["scope"],
      relatedRequirementIds: [],
      evidence: [],
    },
    {
      id: "q4",
      question: "What specific outcome or change is wanted?",
      priority: "high",
      rationale: "Unclear objectives lead to scope creep.",
      impactAreas: ["scope", "timeline"],
      relatedRequirementIds: [],
      evidence: [],
    },
    {
      id: "q5",
      question: "Which deliverables must be included to consider the work complete?",
      priority: "medium",
      rationale: "Deliverables define scope and acceptance criteria.",
      impactAreas: ["scope", "implementation"],
      relatedRequirementIds: [],
      evidence: [],
    },
  ];

  return {
    status: "insufficient_information",
    originalRequest,
    requirements: [],
    ambiguities: [],
    brief: {
      title: "",
      projectOverview: "",
      objectives: "",
      confirmedDeliverables: "",
      confirmedRequirements: "",
      technicalConstraints: "",
      timelineAndResponsibilities: "",
      scopeOfWork: "",
      unresolvedRequirements:
        "To be confirmed: provide more detail about what should be built, for whom, and by when.",
    },
    checklist: [],
    questions,
  };
}

/* -------------------------------------------------------------------------- */
/* Brief + checklist assembly                                                 */
/* -------------------------------------------------------------------------- */

function articleFor(label: string): string {
  return /^[aeiou]/i.test(label) ? "an" : "a";
}

function asSentence(value: string): string {
  const trimmed = value.trim();
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function buildOverview(
  typeLabel: string | null,
  pagesDescription: string | null,
  featureLabels: string[],
  ambiguities: Ambiguity[]
): string {
  const parts: string[] = [];

  if (typeLabel) {
    parts.push(
      `The client has requested ${articleFor(typeLabel)} ${typeLabel.toLowerCase()}.`
    );
  } else {
    parts.push("The client has requested a project.");
  }

  if (pagesDescription) {
    parts.push(`Confirmed scope: ${pagesDescription}.`);
  }

  if (featureLabels.length > 0) {
    parts.push(`Confirmed features: ${joinList(featureLabels)}.`);
  }

  if (!pagesDescription && featureLabels.length === 0) {
    parts.push("The core scope, including pages and features, is not yet defined.");
  }

  if (ambiguities.length > 0) {
    parts.push(
      `Ambiguous wording (${joinList(
        ambiguities.map((item) => `"${item.term}"`)
      )}) still needs clarification.`
    );
  }

  return parts.join(" ");
}

function buildChecklist(
  requirements: Requirement[],
  ambiguities: Ambiguity[],
  questions: Question[],
  hasExplicitDeadline: boolean,
  hasVagueDeadline: boolean
): ChecklistItem[] {
  const checklist: ChecklistItem[] = [];

  const push = (
    title: string,
    description: string,
    classification: Classification,
    evidence: Evidence[] = []
  ) => {
    const status =
      classification === "Confirmed"
        ? "complete"
        : classification === "Unclear"
          ? "needs_confirmation"
          : "missing";
    checklist.push({
      id: `c${checklist.length + 1}`,
      title,
      description,
      status,
      classification,
      evidence,
    });
  };

  const typeRequirement = requirements.find((item) => item.kind === "project_type");
  const scopeRequirements = requirements.filter(
    (item) => item.kind === "feature" || item.kind === "pages"
  );
  const techRequirement = requirements.find((item) => item.kind === "technology");
  const paymentRequirement = requirements.find((item) => item.kind === "dependency");

  push(
    "Project type identified",
    typeRequirement
      ? typeRequirement.description
      : "The type of product to build is not yet clear.",
    typeRequirement ? "Confirmed" : "Missing",
    typeRequirement?.evidence ?? []
  );

  push(
    "Scope and deliverables defined",
    scopeRequirements.length > 0
      ? scopeRequirements.map((item) => item.title).join(", ")
      : "Pages and features still need to be agreed.",
    scopeRequirements.length > 0 ? "Confirmed" : "Missing",
    scopeRequirements.flatMap((item) => item.evidence)
  );

  push(
    "Delivery timeline agreed",
    hasExplicitDeadline
      ? "A concrete delivery date has been provided."
      : hasVagueDeadline
        ? "Only a vague deadline was provided; agree on a specific date."
        : "No delivery date was provided.",
    hasExplicitDeadline ? "Confirmed" : hasVagueDeadline ? "Unclear" : "Missing"
  );

  push(
    "Technology stack agreed",
    techRequirement
      ? techRequirement.description
      : "No technology constraints were specified.",
    techRequirement ? "Confirmed" : "Missing",
    techRequirement?.evidence ?? []
  );

  push(
    "Ambiguous wording resolved",
    ambiguities.length > 0
      ? `Clarify: ${joinList(ambiguities.map((item) => `"${item.term}"`))}.`
      : "No ambiguous terms were detected.",
    ambiguities.length > 0 ? "Unclear" : "Confirmed",
    ambiguities.map((item) => item.evidence)
  );

  push(
    "Open questions answered",
    questions.length > 0
      ? `${questions.length} open question${questions.length === 1 ? "" : "s"} remain.`
      : "No open questions remain.",
    questions.length > 0 ? "Unclear" : "Confirmed"
  );

  if (requirements.some((item) => item.kind === "dependency")) {
    push(
      "Third-party providers selected",
      paymentRequirement
        ? paymentRequirement.description
        : "A required third-party provider is still unspecified.",
      paymentRequirement ? "Confirmed" : "Missing",
      paymentRequirement?.evidence ?? []
    );
  }

  if (ambiguities.some((item) => item.term)) {
    push(
      "Design direction confirmed",
      ambiguities.length > 0
        ? "Design expectations need a concrete reference or definition."
        : "Design direction is confirmed.",
      ambiguities.length > 0 ? "Unclear" : "Confirmed"
    );
  }

  return checklist;
}

/* -------------------------------------------------------------------------- */
/* Main analyzer                                                              */
/* -------------------------------------------------------------------------- */

export async function runAnalysis(
  originalRequest: string
): Promise<AnalysisResult> {
  const request = (originalRequest ?? "").toString();
  const trimmed = request.trim();

  if (trimmed.length === 0) {
    return insufficientInformation("");
  }

  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;

  const requirements: Requirement[] = [];
  const ambiguities: Ambiguity[] = [];

  const addRequirement = (
    partial: Omit<Requirement, "id">
  ): Requirement => {
    const requirement: Requirement = {
      ...partial,
      id: `req${requirements.length + 1}`,
    };
    requirements.push(requirement);
    return requirement;
  };

  /* Project type ---------------------------------------------------------- */
  let typeLabel: string | null = null;
  let typeSpan: Span | null = null;
  for (const rule of PROJECT_TYPES) {
    const span = rule.patterns
      .map((pattern) => findSpan(trimmed, pattern))
      .find((value): value is Span => Boolean(value));

    if (span) {
      typeLabel = rule.label;
      typeSpan = span;
      const numberPages = findSpan(trimmed, NUMBER_PAGES);
      addRequirement({
        kind: "project_type",
        classification: "Confirmed",
        title: rule.label,
        description: numberPages
          ? `${numberPages.quote} ${rule.label.toLowerCase()} project`
          : `${rule.label} project`,
        evidence: [span],
        clarificationNeeded: null,
        impactAreas: rule.impactAreas,
      });
      break;
    }
  }

  /* Deadline -------------------------------------------------------------- */
  const explicitDeadline =
    findSpan(trimmed, EXPLICIT_DEADLINE) ?? findSpan(trimmed, BARE_DATE);
  const relativeDeadline = findSpan(trimmed, RELATIVE_DEADLINE);
  const vagueDeadline = findSpan(trimmed, VAGUE_DEADLINE);

  if (explicitDeadline || relativeDeadline) {
    const span = (explicitDeadline ?? relativeDeadline) as Span;
    addRequirement({
      kind: "deadline",
      classification: "Confirmed",
      title: "Deadline",
      description: cleanDeadline(span.quote),
      evidence: [span],
      clarificationNeeded: null,
      impactAreas: ["timeline"],
    });
  } else if (vagueDeadline) {
    addRequirement({
      kind: "deadline",
      classification: "Unclear",
      title: "Deadline",
      description: `Vague deadline: "${vagueDeadline.quote}"`,
      evidence: [vagueDeadline],
      clarificationNeeded: "What is the required completion timeline?",
      impactAreas: ["timeline"],
    });
  }

  /* Pages ----------------------------------------------------------------- */
  const pageCount = findSpan(trimmed, NUMBER_PAGES);
  const pageCountNumber = pageCount
    ? pageCount.quote.match(/\d+/)?.[0] ?? null
    : null;
  const pageNameSpans = findAllSpans(trimmed, PAGE_NAME_PATTERN);
  const uniquePageNames: string[] = [];
  const pageEvidence: Evidence[] = [];

  for (const span of pageNameSpans) {
    // A page name that is really the project type (for example "portfolio"
    // in "portfolio website") is not an additional page.
    if (typeSpan && overlaps(span, typeSpan)) continue;

    const name = capitalize(span.quote.toLowerCase());
    if (!uniquePageNames.includes(name)) {
      uniquePageNames.push(name);
      pageEvidence.push(span);
    }
  }

  const mentionsPages = /\bpages?\b/i.test(trimmed);
  const hasPageScope =
    Boolean(pageCount) ||
    uniquePageNames.length >= 2 ||
    (mentionsPages && uniquePageNames.length >= 1);

  let pagesDescription: string | null = null;

  if (hasPageScope) {
    const count = pageCountNumber ? Number(pageCountNumber) : null;
    let description: string;

    if (count && uniquePageNames.length > 0) {
      description = `${count} pages: ${joinList(uniquePageNames)}`;
    } else if (count) {
      description = `${count} pages required`;
    } else if (uniquePageNames.length > 0) {
      description = `Pages: ${joinList(uniquePageNames)}`;
    } else {
      description = "Pages required";
    }

    pagesDescription = description;

    addRequirement({
      kind: "pages",
      classification: "Confirmed",
      title: pageCountNumber ? `${pageCountNumber}-page site` : "Pages",
      description,
      evidence: pageCount ? [pageCount, ...pageEvidence] : pageEvidence,
      clarificationNeeded: null,
      impactAreas: ["scope", "implementation"],
    });
  }

  /* Features -------------------------------------------------------------- */
  const featureRequirements: Requirement[] = [];
  const featureSpans: Span[] = [];

  for (const feature of FEATURES) {
    const span = findSpan(trimmed, feature.pattern);
    if (!span) continue;
    if (featureSpans.some((existing) => overlaps(existing, span))) continue;

    featureSpans.push(span);
    featureRequirements.push(
      addRequirement({
        kind: "feature",
        classification: "Confirmed",
        title: feature.title,
        description: feature.description,
        evidence: [span],
        clarificationNeeded: null,
        impactAreas: feature.impactAreas,
      })
    );
  }

  /* Technology ------------------------------------------------------------ */
  const techLabels: string[] = [];
  const techEvidence: Evidence[] = [];
  for (const tech of TECHNOLOGIES) {
    const span = findSpan(trimmed, tech.pattern);
    if (!span) continue;
    if (techEvidence.some((existing) => overlaps(existing, span))) continue;
    techLabels.push(tech.label);
    techEvidence.push(span);
  }

  if (techLabels.length > 0) {
    addRequirement({
      kind: "technology",
      classification: "Confirmed",
      title: "Technology stack",
      description: techLabels.join(", "),
      evidence: techEvidence,
      clarificationNeeded: null,
      impactAreas: ["implementation"],
    });
  }

  /* Payment provider ------------------------------------------------------ */
  const hasPayment = featureRequirements.some((item) => item.title === "Payment integration");
  const provider = findSpan(trimmed, PAYMENT_PROVIDER);
  if (hasPayment || provider) {
    if (provider) {
      addRequirement({
        kind: "dependency",
        classification: "Confirmed",
        title: "Payment provider",
        description: capitalize(provider.quote.toLowerCase()),
        evidence: [provider],
        clarificationNeeded: null,
        impactAreas: ["implementation", "cost"],
      });
    } else {
      addRequirement({
        kind: "dependency",
        classification: "Missing",
        title: "Payment provider",
        description: "No payment provider was specified.",
        evidence: [],
        clarificationNeeded:
          "Which payment provider should be used (for example, Stripe, PayPal, or Square)?",
        impactAreas: ["scope", "cost", "implementation"],
      });
    }
  }

  /* Missing core scope ---------------------------------------------------- */
  const hasPages = Boolean(pagesDescription);
  const hasFeatures = featureRequirements.length > 0;

  if (!hasPages && !hasFeatures && typeLabel) {
    const typeImpact = ["scope", "implementation"];

    addRequirement({
      kind: "pages",
      classification: "Missing",
      title: "Pages",
      description: "The required pages were not specified.",
      evidence: [],
      clarificationNeeded: `Which pages are required for the ${typeLabel.toLowerCase()}?`,
      impactAreas: typeImpact,
    });

    addRequirement({
      kind: "feature",
      classification: "Missing",
      title: "Features",
      description: "The required features were not specified.",
      evidence: [],
      clarificationNeeded: "What features should the product include?",
      impactAreas: typeImpact,
    });
  }

  /* Vague terms ----------------------------------------------------------- */
  for (const rule of VAGUE_TERMS) {
    const span = findSpan(trimmed, rule.pattern);
    if (!span) continue;
    if (ambiguities.some((item) => item.term === rule.term)) continue;

    const ambiguity: Ambiguity = {
      id: `amb${ambiguities.length + 1}`,
      term: rule.term,
      evidence: span,
      explanation: rule.explanation,
      clarificationNeeded: rule.clarification,
    };
    ambiguities.push(ambiguity);

    if (rule.design) {
      addRequirement({
        kind: "constraint",
        classification: "Unclear",
        title: `${capitalize(rule.term)} design`,
        description: rule.explanation,
        evidence: [span],
        clarificationNeeded: rule.clarification,
        impactAreas: ["scope", "implementation"],
      });
    }
  }

  /* Fallback for a descriptive but unnamed project ------------------------ */
  const hasSignal =
    Boolean(typeLabel) ||
    featureRequirements.length > 0 ||
    techLabels.length > 0 ||
    hasPageScope ||
    Boolean(explicitDeadline || relativeDeadline || vagueDeadline) ||
    ambiguities.length > 0;

  if (!hasSignal) {
    if (wordCount < 8 || !ACTION_VERB.test(trimmed)) {
      return insufficientInformation(trimmed);
    }

    addRequirement({
      kind: "project_type",
      classification: "Unclear",
      title: "Project scope",
      description:
        "The request describes an intent but does not name a concrete product type or feature set.",
      evidence: [],
      clarificationNeeded:
        "What type of product should be built (website, web app, mobile app, API, or something else)?",
      impactAreas: ["scope", "implementation"],
    });
  } else if (!typeLabel && featureRequirements.length === 0 && wordCount < 6) {
    return insufficientInformation(trimmed);
  }

  /* Questions ------------------------------------------------------------- */
  const candidates: Array<{
    question: string;
    priority: Question["priority"];
    rationale: string;
    impactAreas: string[];
    relatedRequirementIds: string[];
    evidence: Evidence[];
  }> = [];

  const pushQuestion = (
    question: string,
    priority: Question["priority"],
    rationale: string,
    impactAreas: string[],
    relatedRequirementIds: string[],
    evidence: Evidence[]
  ) => {
    const normalized = question.trim().toLowerCase();
    if (candidates.some((item) => item.question.trim().toLowerCase() === normalized)) {
      return;
    }
    candidates.push({
      question: question.trim(),
      priority,
      rationale,
      impactAreas,
      relatedRequirementIds,
      evidence,
    });
  };

  for (const ambiguity of ambiguities) {
    const related = requirements.filter(
      (item) =>
        item.classification === "Unclear" &&
        item.title.toLowerCase().includes(ambiguity.term.toLowerCase())
    );
    pushQuestion(
      ambiguity.clarificationNeeded,
      "high",
      ambiguity.explanation,
      related[0]?.impactAreas ?? ["scope", "implementation"],
      related.map((item) => item.id),
      [ambiguity.evidence]
    );
  }

  for (const requirement of requirements) {
    if (requirement.classification === "Missing") {
      const priority: Question["priority"] =
        requirement.title === "Payment provider" || requirement.kind === "feature"
          ? "high"
          : "medium";
      pushQuestion(
        requirement.clarificationNeeded ??
          `Please provide more detail about ${requirement.title.toLowerCase()}.`,
        priority,
        requirement.description,
        requirement.impactAreas,
        [requirement.id],
        requirement.evidence
      );
    } else if (requirement.classification === "Unclear") {
      const priority: Question["priority"] =
        requirement.kind === "deadline" ? "high" : "medium";
      pushQuestion(
        requirement.clarificationNeeded ??
          `Can you clarify ${requirement.title.toLowerCase()}?`,
        priority,
        requirement.description,
        requirement.impactAreas,
        [requirement.id],
        requirement.evidence
      );
    }
  }

  const priorityWeight: Record<Question["priority"], number> = {
    high: 0,
    medium: 1,
    low: 2,
  };
  candidates.sort(
    (a, b) => priorityWeight[a.priority] - priorityWeight[b.priority]
  );

  const questions: Question[] = candidates.map((candidate, index) => ({
    id: `q${index + 1}`,
    ...candidate,
  }));

  /* Brief ----------------------------------------------------------------- */
  const confirmed = requirements.filter(
    (item) => item.classification === "Confirmed"
  );
  const featureLabels = featureRequirements.map((item) => item.title);
  const deadlineRequirement = requirements.find((item) => item.kind === "deadline");
  const techRequirement = requirements.find((item) => item.kind === "technology");

  const overview = buildOverview(typeLabel, pagesDescription, featureLabels, ambiguities);

  const objectives = (() => {
    const targets: string[] = [];
    if (pagesDescription) targets.push(pagesDescription.toLowerCase());
    if (featureLabels.length > 0) targets.push(joinList(featureLabels).toLowerCase());
    if (targets.length === 0) {
      return "To be confirmed: define the primary business objectives and success criteria.";
    }
    return `Deliver the confirmed scope: ${joinList(targets)}. Confirm the measurable business outcomes and acceptance criteria before work begins.`;
  })();

  const confirmedDeliverables =
    confirmed.length > 0
      ? confirmed.map((item) => asSentence(item.description)).join(" ")
      : "To be confirmed: no deliverables have been confirmed from the request.";

  const confirmedRequirements =
    confirmed.length > 0
      ? confirmed.map((item) => item.title).join(", ")
      : "To be confirmed: no requirements have been confirmed from the request.";

  const technicalConstraints = techRequirement
    ? `Use ${techRequirement.description}.`
    : "To be confirmed: no technology stack or platform constraints were specified.";

  const timelineAndResponsibilities =
    deadlineRequirement && deadlineRequirement.classification === "Confirmed"
      ? `Delivery target: ${deadlineRequirement.description}. Ownership and responsibilities are not yet assigned.`
      : deadlineRequirement
        ? "To be confirmed: only a vague deadline was provided. Agree on a specific date and owners."
        : "To be confirmed: no delivery date or responsibility split was provided.";

  const scopeOfWork = (() => {
    const parts: string[] = [];
    if (pagesDescription) parts.push(pagesDescription);
    if (featureLabels.length > 0) parts.push(`Features: ${joinList(featureLabels)}`);
    if (parts.length === 0) {
      return "To be confirmed: pages, features, and deliverables are not defined.";
    }
    return `${parts.join(". ")}.`;
  })();

  const unresolvedRequirements = unresolvedSummary(requirements);

  const brief: Brief = {
    title: typeLabel ?? "Project",
    projectOverview: overview,
    objectives,
    confirmedDeliverables,
    confirmedRequirements,
    technicalConstraints,
    timelineAndResponsibilities,
    scopeOfWork,
    unresolvedRequirements,
  };

  const checklist = buildChecklist(
    requirements,
    ambiguities,
    questions,
    Boolean(explicitDeadline || relativeDeadline),
    Boolean(vagueDeadline)
  );

  return applyScopeChecks({
    status: "success",
    // Offsets are computed on the trimmed text; store that same text so every
    // slice(originalRequest, start, end) reproduces its quote.
    originalRequest: trimmed,
    requirements,
    ambiguities,
    brief,
    checklist,
    questions,
  });
}
