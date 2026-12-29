# website_frontend

Web product: marketing, auth, tutor chat with voice, learn and roadmap, PYQ browser, assessments, evaluation viewer, share pages. Source: TotalEducationn/website_frontend (read-only).

Stack: Next.js 15 App Router / TypeScript / Tailwind

See AGENTS.md for the rules agents follow here, and docs/plan.md for the milestone plan.

Use Node 22. Run `npm ci`, then `npm run dev` for local development.
Run `npx playwright install chromium` or set CHROMIUM_PATH to an installed executable.
Run `npm test` for formatting, lint, types, unit tests, production build and browser journeys.
Run `sh tests/container.sh` with Docker for the production image smoke test.
The public GET /health endpoint reports process readiness. No credentials are required.

## Accounts and tutor

Set STUDY_API_URL to the backend origin on the Next server (default http://127.0.0.1:3001).
Serve the frontend over HTTPS with the original protocol forwarded. Sign in at /auth.
Session cookies are HTTP-only. Chat history stays in the current page.
The browser can dictate and speak answers where supported. Dictation may use a
browser vendor service. An installed browser LanguageModel enables optional
on-device streaming. Local practice reveals worked examples progressively.

The backend revision in contracts/revision publishes authentication but no
tutor socket schemas. The WebSocket transport is isolated until those schemas
are available. No tutor frames are sent. Styling uses existing system defaults
pending the Stitch export.

To update the client, copy the exact backend main openapi.json into contracts/,
record the matching revision and run npm run generate. CI compares the upstream
file and generated types. The production build regenerates them offline.
Playwright requires Git, Docker, OpenSSL and network access. It builds the pinned
backend in a temporary directory, starts it on port 3199 with disposable Postgres,
and serves Next on port 3100. Voice and on-device AI browser APIs are simulated
in the voice journey.
