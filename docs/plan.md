# JEE study web application

## Release status

M0–M2 shipped. Registration includes web age attestation and Stitch tokens are installed. M3 chat now reports reconnect and busy states and restores failed questions. Voice capture handles interruptions and limits, and playback failures preserve text. The server authenticates the tutor socket with HTTP-only session cookies. The Compose journey now covers attested registration through chat, worksheet submission and PDF content verification. The milestone descriptions below record scope.

## M0 — build and deployment

Commit `chore: bootstrap Next.js app and production checks`. Deliver Next 15 App Router, strict TypeScript, Tailwind, ESLint, Prettier, lockfile, environment example, standalone non-root image and GET /health. CI on every push and PR.
Files — app/{layout,page}.tsx, app/globals.css, app/health/route.ts, root tool configs, Dockerfile, .github/workflows/ci.yml, tests and e2e.
Tests — format, lint, typecheck, unit response contract, production build, Chromium home and HTTP health smoke, built image HTTP smoke.

## M1 — guest practice

Commit `feat: add subject practice and worked solutions`. Deliver landing page with subject selection, original single-choice Physics, Chemistry and Mathematics sets, one submission per item, answer feedback with reasoning, progress, final score and retry. Label samples distinctly from PYQs.
Files — app/page.tsx, app/practice/[subject]/page.tsx, components/Practice.tsx, lib/{questions,practice}.ts.
Tests — validate IDs, choices and keys, scoring and boundaries, unknown route, keyboard submission, wrong and correct feedback, completion and restart in Chromium.

## M2 — personal review

Commit `feat: save completed attempts and review missed questions`. Keep completed runs on this browser, show subject results, offer targeted retry of latest misses per subject and clear history. Preserve original progress until retry finishes. Explain storage limits. No account required.
Files — lib/history.ts, components/{History,Practice}.tsx, app/review/page.tsx, tests/history.test.ts and e2e/review.spec.ts.
Tests — malformed, obsolete and unavailable storage, subject separation, retry merge, empty and perfect states, reload persistence, retry through resolution and confirmed reset.

## M3 — connected onboarding and tutor

Commit `feat: connect accounts and tutor sessions`. Gate on versioned website_backend OpenAPI and socket protocol plus Stitch export. Pin revision, generate client in build, check drift in CI. Apply tokens, implement signup, login, logout, authenticated first question, text streaming, cancellation and voice controls.
Files — contracts/, scripts/generate, lib/api/, lib/socket/{transport,state,audio}.ts, app/{auth,tutor}/, styles/tokens.css.
Tests — schema and error envelope fixtures, session expiry, transport reconnect, state ordering, audio buffering and mic denial units, protocol replay and Playwright signup to first answer and chat against disposable backend.

## M4 — curriculum and question bank

Commit `feat: integrate learning roadmap and paper practice`. Deliver lessons, mastery, spaced review, PYQ filters, search and timed assessments with resume through generated client.
Files — app/{learn,roadmap,flashcards,pyq,assessments}/, lib/study/, components/math/.
Tests — scheduling and timer units, pagination and submission contracts, formula accessibility, reload during assessment, Playwright search to graded attempt and lesson completion.

## M5 — grading and distribution

Commit `feat: deliver evaluation viewer worksheets and sharing`. Upload scripts, follow job states, display rubric and feedback, generate worksheets, export PDF and support scoped public links.
Files — app/{evaluate,worksheets,share}/, lib/jobs/, components/evaluation/, e2e/.
Tests — job transitions, failures and cancellation, contract validation, access revocation, Playwright evaluation and PDF download with content checks, mobile and keyboard regression across all journeys.

## Release risks

- Contract drift or missing design exports can delay M3. Block dependent integrations until upstream artifacts exist. Never infer payloads or access service databases.
- Storage can be denied, evicted or shared. Store bounded anonymous answer indexes only, validate on read and allow deletion. Never persist credentials in study data.
- Browser audio, long jobs and math layout vary by device. Exercise permission failures, interrupted sessions and narrow viewports before release.
- Keep secrets in environment only. Use disposable test services over versioned HTTP. This frontend owns no database or queue. Split source modules before 600 lines.
