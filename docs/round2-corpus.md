# Round 2 corpus: 10 requests through the analyzer

Round 1 promised "10 sample requests" tested against the analyzer. This is that
run, made reproducible: the requests live in `tests/fixtures/corpus.ts` and
`tests/corpus.test.ts` asserts the results below on every `npm test`.

## Method

- Ten requests shaped like real client messages: one line, a full brief, a
  contradictory scope, a request too short to analyze, and six in between.
- Each is passed to `runAnalysis()` — the same function the API route calls.
- The test asserts the returned status, project title, requirement
  classifications, and flagged ambiguous terms.
- It also asserts **traceability**: every evidence quote the engine reports must
  be an exact slice of the request at its recorded offsets
  (`request.slice(start, end) === quote`). A quote the client never wrote would
  fail the test.

## Results

Counts are requirements classified **Confirmed / Unclear / Missing**.
Checklist is completed items over total items.

| Request | Input | Project | C / U / M | Ambiguities | Questions | Checklist |
| --- | --- | --- | --- | --- | --- | --- |
| one-line vague | "Build a modern website quickly." | Website | 1 / 2 / 2 | modern | 4 | 2/7 |
| detailed and dated | "Build a 5-page portfolio website using Next.js and Tailwind CSS. In..." | Portfolio Website | 4 / 0 / 0 | — | 0 | 6/6 |
| self-contradicting scope | "Build a simple e-commerce site with no shopping cart, but customers..." | E-Commerce Website | 3 / 1 / 0 | simple | 1 | 3/7 |
| too short to analyze | "Make it better." | — | 0 / 0 / 0 | — | 5 | 0/0 |
| commerce with a provider gap | "Create an e-commerce website with product search, user login and pa..." | E-Commerce Website | 4 / 1 / 1 | simple | 2 | 3/8 |
| deadline only | "Redesign our site by 15 January 2027." | Website | 2 / 0 / 2 | — | 2 | 4/6 |
| mobile booking app | "Build a mobile app for booking gym classes with login, notification..." | Mobile App | 7 / 0 / 0 | — | 0 | 6/7 |
| dashboard with stack | "Build an admin dashboard with user management, role permissions and..." | Dashboard | 6 / 0 / 0 | — | 0 | 5/6 |
| missing ownership | "We need a new website and someone to manage the content. Budget is ..." | Website | 1 / 0 / 2 | — | 2 | 3/6 |
| multi-deliverable with urgency | "We need a landing page, a blog, and a customer portal. Use WordPres..." | Landing Page | 5 / 2 / 0 | modern | 2 | 3/7 |

## What the run shows

- **The short request fails safely.** "Make it better." returns
  `insufficient_information` with five discovery questions and no invented
  requirements — the engine asks instead of guessing.
- **A complete request produces a complete brief.** The portfolio request has no
  open questions and a fully checked list: pages, stack, and date all confirmed.
- **Vague wording is caught where it matters.** "modern" and "simple" become
  Unclear requirements with clarification questions, and "ASAP" keeps the
  deadline Unclear rather than guessing a date.
- **Missing decisions become questions, not silence.** A payment feature with no
  named provider adds a Missing "Payment provider" requirement; a deadline with
  no scope adds Missing pages and features.
- **100% of reported quotes exist in the input** across all ten requests — 46
  requirements, 4 ambiguities, 18 questions, and 60 checklist items.

## Stated deliverables found

Round 1 set a target of **90%+ of stated deliverables found across 10 sample
requests**. Counting every explicitly named page, feature, or content item the
client asks for (the product type itself excluded, since it is always captured):

| Request | Named items | Found |
| --- | --- | --- |
| one-line vague | none | — |
| detailed and dated | Home, About, Projects, Blog, Contact | 5/5 |
| self-contradicting scope | shopping cart | 1/1 |
| too short to analyze | none | — |
| commerce with a provider gap | product search, login, payments | 3/3 |
| deadline only | none | — |
| mobile booking app | booking, login, notifications, payments | 4/4 |
| dashboard with stack | user management, role permissions, CSV export | 3/3 |
| missing ownership | content management | 0/1 |
| multi-deliverable with urgency | blog, customer portal, analytics, contact form | 4/4 |
| **Total** | **21** | **20 (95%)** |

The run is why five rules were added before submission: user management, role
permissions, CSV export, WordPress, and customer portal. The three feature rules
and portal recognition took deliverable recall from 76% (16/21) to 95% (20/21),
and WordPress now appears as a technical constraint. The one remaining miss is
content ownership.

## Limitations this run exposed

These are real engine gaps, recorded rather than hidden. None is asserted as
correct in the test suite.

1. **Contradictions are not detected.** "no shopping cart, but customers must be
   able to buy products with a cart" is classified as a Confirmed "Shopping
   cart" requirement. The engine matches terms; it does not check whether they
   agree with each other.
2. **Matching uses closed vocabularies.** There are 23 feature rules, 25
   technology labels, and 22 page names. Anything outside them is silently
   dropped rather than flagged as unscoped — "someone to manage the content"
   produces no requirement, which is the one recall miss above.
3. **Responsibility is not a requirement kind.** The engine captures what must
   be built, not who builds or owns it, so "someone to manage the content" adds
   no ownership item and no question about it.
4. **One project type per request.** "a landing page, a blog, and a customer
   portal" is titled "Landing Page"; the other two appear only inside the Pages
   requirement, not as separate deliverables.
5. **Vague speed words are not ambiguities.** "quickly" and "ASAP" keep the
   deadline Unclear but do not appear in the ambiguity list, which covers
   subjective quality words only.

The first gap is the most serious for a real client conversation, and it is the
main reason Round 3 proposes a model-assisted pass (see `docs/submission.md`).
