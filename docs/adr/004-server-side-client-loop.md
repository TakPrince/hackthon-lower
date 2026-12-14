# ADR 004 — Opaque share tokens with a server-side client loop

**Status:** Accepted · 13 December 2026
**Context:** Round 3 requires a client clarification loop where the client
answers with one click and the freelancer's brief updates without opening a
reply link. Round 2 links had to carry all question text: about 780 characters
per link, and base64 is not encryption, so anyone who saw the link could read
the title, request and questions. A client browser and a freelancer browser
share no storage, so answers cannot travel without a server in the middle.

## Decision

"Share questions" posts the question list to `POST /api/share` and copies a
link containing only a random 12-character token (`/client?s=…`). The payload
is stored under `briefready:share:<token>` with a 30-day expiry. `GET
/api/share?token=…` returns the questions to the client page. Client answers go
to `POST /api/answers`, keyed by project id; the freelancer's page polls
`GET /api/answers` and merges new replies into the draft.

Storage is Upstash Redis when `KV_REST_API_URL` and `KV_REST_API_TOKEN` are set
(the `UPSTASH_REDIS_REST_*` names also work). Otherwise both stores use a
process-local map. If the share API cannot be reached, the button falls back to
the old self-contained `?q=` link, which old links still use.

## Why

- A short link is possible only if the question text lives somewhere else.
- A random token keeps project details out of chat messages, email and browser
  history. It is not a secret from whoever receives the link — that person must
  be able to read the questions.
- Redis is already available on Vercel and needs no separate account here. The
  30-day expiry keeps records from growing forever.
- Keeping the old decoder means links already sent to clients do not break.

## Consequences

- The URL is about 52 characters instead of about 780, and exposes no title,
  request or question text.
- Clients can add an optional note alongside their answers. It is stored with
  the response, shown in the freelancer's "Client responses" list and carried
  by the legacy reply link; it is not merged into the brief itself.
- The token is a bearer credential: anyone holding the link can read the
  questions and post answers. There is no login, by design for a hackathon
  demo.
- Shared storage is required for reliability across serverless instances. With
  only the process-local fallback, a token written on one instance may be
  missing on another, and answers may not reach the freelancer. Configure the
  KV variables before a public demo.
- Project drafts, versions and history stay in the browser's `localStorage`.
  Only share payloads and client answers exist server-side, which supersedes
  the "no server record" statement in ADR 002.
