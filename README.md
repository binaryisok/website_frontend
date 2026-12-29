# website_frontend

Web product: marketing, auth, tutor chat with voice, learn and roadmap, PYQ browser, assessments, evaluation viewer, share pages. Source: TotalEducationn/website_frontend (read-only).

Stack: Next.js 16 App Router / TypeScript / Tailwind

See AGENTS.md for the rules agents follow here, and docs/plan.md for the milestone plan.

Use Node 22. Run `npm ci`, then `npm run dev` for local development.
Run `npx playwright install chromium` or set CHROMIUM_PATH to an installed executable.
Run `npm test` for formatting, lint, types, unit tests, production build and browser journeys.
Run `sh tests/container.sh` with Docker for the production image smoke test.
The public GET /health endpoint reports process readiness. No credentials are required.

## Page metadata

Each route sets its title, description, Open Graph and Twitter card tags from `lib/metadata.ts`.
Set STUDY_SITE_URL to the public origin (for example https://jee.example.org) on the Next server
to add canonical links and og:url. Without it, or with a value that is not a plain http or https
origin, those absolute URLs are omitted. Signed-in pages and share pages are marked noindex.

## Accounts and tutor

Set STUDY_API_URL to the backend origin on the Next server (default http://127.0.0.1:3001).
Serve the frontend over HTTPS with the original protocol forwarded. Sign in at /auth.
The browser sends turns to the same-origin /tutor/stream route. Next validates
the session and opens the backend WebSocket at /v1/tutor. Set STUDY_SERVER_SOCKET_ORIGIN
on the server if the gateway has a different origin. Both tokens stay in
HTTP-only cookies. Disable proxy buffering for the streaming response.
Configure the backend LLM service for live answers.

The gateway persists tutor events. This page keeps the conversation ID and cursor
in memory, reconnects with the last processed event ID and retries the same turn
ID. Reloading starts a new conversation. Stop closes the socket and starts a fresh
conversation on the next question. The protocol has no cancel frame, so stopped
turns may still count toward quota.

Record voice captures up to 60 seconds of 16 kHz mono PCM. Choose Send recording
or Discard. Replies use 24 kHz PCM. Dictation is a separate browser feature that
may use a vendor speech service. The build generates semantic CSS variables from the Stitch token export.

To update the client, copy the exact backend main openapi.json into contracts/
and both tutor schemas into contracts/tutor/. Record the matching revision in
contracts/revision and run npm run generate. CI compares the upstream files and
generated types. Production builds regenerate them offline.

## Browser integration tests

Playwright uses Linux host networking, Docker Compose v2 or newer, Git, OpenSSL
and network access. After `npm run build`, run
`npx playwright test e2e/study.spec.ts -g "attested signup"` to exercise the full
registration, chat, worksheet and PDF journey. Run `npm test` for all checks
including the production build and browser journeys.

Playwright starts `tests/backend.sh`, which builds the pinned backend in a
temporary directory, checks its contracts and supplies ephemeral secrets to
`deploy/compose.yml`. Compose runs PostgreSQL, the gateway on 3199 and the
standalone Next server on 3100. Leave ports 3100, 3198 and 3199 free.
The local test double on 3198 supplies deterministic model and grading responses
and renders PDFs with Chromium. Voice tests simulate microphone input and
dictation. The harness tears down its containers and volumes on exit.
