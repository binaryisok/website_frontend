# website_frontend

Web product: marketing, auth, tutor chat with voice, learn and roadmap, PYQ browser, assessments, evaluation viewer, share pages. Source: TotalEducationn/website_frontend (read-only).

Stack: Next.js 15 App Router / TypeScript / Tailwind

See AGENTS.md for the rules agents follow here, and docs/plan.md for the milestone plan.

Use Node 22. Run `npm ci`, then `npm run dev` for local development.
Run `npx playwright install --with-deps chromium` or set CHROMIUM_PATH to an installed executable.
Run `npm test` for formatting, lint, types, unit tests, production build and browser journeys.
Run `sh tests/container.sh` with Docker for the production image smoke test.
The public GET /health endpoint reports process readiness. No credentials are required.
