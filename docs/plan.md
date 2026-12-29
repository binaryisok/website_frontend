# JEE study web application

## Release status

The connected registration, tutor and worksheet journey is implemented. The frontend tracks the backend revision in [contracts/revision](../contracts/revision). The build generates the TypeScript API client and socket declarations from that revision and CSS variables from the Stitch export. CI checks the upstream contracts and generated output.

| Area      | Delivered                                                                                                                                                                                                                                                                                                                                                                                    | Verification                                                                                                                                                                                                                             |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chat      | Partial answers, ordered event replay, busy and reconnect notices, cancellation and draft recovery. Explicit empty, loading, slow-response (no new content for 15 s, with Stop and retry) and error states (failed turn marked Not finished with its message and Retry). A failed session check offers Try again.                                                                            | Transport, reducer and `tests/phase.test.ts` state tests. Chromium interruption and truncated response replay. `e2e/states.spec.ts` covers each state and its retry.                                                                     |
| Voice     | Record up to 60 seconds of 16 kHz mono PCM. Send, retry or discard the recording. Pause, resume or stop 24 kHz replies and browser speech. Retry speech from the answer text.                                                                                                                                                                                                                | Unit tests cover PCM scheduling and controls. Chromium covers simulated input, permission denial, empty transcripts, upload retry, playback failure and browser synthesis recovery.                                                      |
| Session   | The Next server authenticates the backend WebSocket. Both session cookies are HTTP-only and secure in production. Browser code receives conversation events and status messages.                                                                                                                                                                                                             | Chromium checks cookies, storage, DOM, response bodies and outgoing socket frames. The relay rejects cross-site submissions and browser auth frames.                                                                                     |
| Worksheet | One signed-in journey from explicit adult confirmation through chat and a text worksheet to an annotated PDF                                                                                                                                                                                                                                                                                 | Playwright parses the download and checks the submitted answer and grading feedback.                                                                                                                                                     |
| Access    | Keyboard focus stays on or moves to the next tutor control when record, send, discard, stop or playback buttons swap. Recording and reply audio controls sit in labelled groups. One persistent status region announces progress and errors; the recording clock is a silent timer. With a reduced-motion preference, any animation or transition lasts 0.01 ms and smooth scrolling is off. | Chromium checks tab order, focus after each swap, accessible names and descriptions, computed motion styles with and without the preference, and that voice turns, playback, storage, globals and client bundles carry no session token. |

### Verification on 29 December 2026

- **Main at 54ded99** passed both jobs on the [first attempt](https://github.com/binaryisok/website_frontend/actions/runs/52557393827). The [ESLint 10 dependency branch](https://github.com/binaryisok/website_frontend/actions/runs/52557808772) failed during installation before tests ran.
- **Voice at 1c56989** passed [verification and platform CI](https://github.com/binaryisok/website_frontend/actions/runs/52558664566). The integration suite uses a simulated microphone and deterministic replies. It checks that retry sends identical audio and that whitespace-only transcription leaves a visible message. Failed recordings stay in page memory for manual retry or discard. Retrying read-aloud uses browser speech synthesis without sending another question.
- **Platform at 6166912** passed the [extended Chromium journey](https://github.com/binaryisok/website_frontend/actions/runs/52559248417) against backend `6c2d32a`. It checks registration, a text answer, two optics questions, the PDF contents and answer key, sign-out and access to the tutor after sign-out.
- **Accessibility at faba0ae** passed [verification and platform CI](https://github.com/binaryisok/website_frontend/actions/runs/52563861720). The new `e2e/accessibility.spec.ts` and the voice cases in `e2e/security.spec.ts` ran in Chromium against the integration stack.
- **Local run at d16d68b** (Node 22.23.3, Docker 29.8.2, `INSTABOX_HEADLESS=1`): `npm test` exited 0. Prettier, ESLint, typecheck and the production build passed. The Node test runner reported 26 tests, 26 passed, 0 failed, 0 skipped. Playwright reported 37 of 37 passed in 11 files, including all 4 tests in `e2e/accessibility.spec.ts`. A flakiness check with `--repeat-each=3` reported 111 of 111 passed with no retries or flaky results. Lighthouse performance scores were 1.00 for `/dashboard` and 0.92 for `/tutor`, against a 0.75 budget. No fixes were needed. `tests/container.sh` and `tests/platform.sh` were not run locally.
- **Main at d16d68b** passed both CI jobs in [run 52565006415](https://github.com/binaryisok/website_frontend/actions/runs/52565006415). The verify job reported 26 of 26 unit and contract tests and 37 of 37 Playwright tests passed. The CI dot reporter does not print file names. `playwright test --list` on the same commit lists 37 tests, including the 4 accessibility tests, and none are skipped or marked `only`, so the 37 passes include them. The platform job reported 1 of 1 passed.
- **Tutor chat states** (local, Node 22.23.3, system Chromium 154): 31 of 31 unit tests passed, and 39 of 42 Playwright tests passed, including the 5 new tests in `e2e/states.spec.ts`. The 3 Stitch screenshot tests fail by the same pixel counts on the unchanged parent commit, so the cause is the local Chromium build and not this change. `tests/platform.sh` ran out of disk while building images locally, so the platform journey is left to CI. The change leaves the success path DOM that `e2e/worksheet.spec.ts` reads unchanged.

### Verified versus unverified at d16d68b

**Verified** by a check that ran and passed on this commit, locally and in CI:

- Formatting, lint, types, generated API client and tokens matching the pinned backend contracts (CI only for the upstream comparison), and the production build.
- 26 unit and contract tests: API client, generated output, health, history, practice, socket transport and reducer, reconnect and worksheet.
- 37 Chromium journeys against the integration stack with provider doubles: chat streaming, interruption and replay, voice capture, recovery and playback, session and cookie isolation, privacy export and deletion, PYQ practice, worksheet upload and annotated PDF, Stitch mobile screenshots, Lighthouse performance budgets and the 4 tutor accessibility tests. Repeated three times locally with no flaky results.
- Platform journey in CI against the pinned backend with real orchestration, workers and PDF renderer and a deterministic model: registration, text answer, two optics questions, PDF contents, sign-out and protected tutor access.
- Non-root production image smoke test (`tests/container.sh`), in CI only.

**Unverified**:

- Screen reader output. NVDA, JAWS, VoiceOver and TalkBack were not run, so live-region announcements are checked only as DOM roles.
- An automated accessibility audit such as axe. Lighthouse runs the performance category only.
- Colour contrast of the Stitch tokens, and keyboard use on study screens other than the tutor.
- Visible reduced motion. The tutor has no animations, so the rule is checked through computed styles only.
- Live transcription, synthesis and model providers. Voice recovery and answer-script evaluation run only against provider doubles.
- Physical microphone and speaker output.
- Browsers other than Chromium.
- The platform harness and container smoke test on a local machine. Both ran only in CI.

## Reproduce the release checks

Use Node 22, Linux Docker Compose v2 or newer, Git, OpenSSL and Chromium. On Instabox, set `INSTABOX_HEADLESS=1` to match CI screenshot dimensions. Run `npm ci`, `npx playwright install chromium` and `npm test`. The suite covers formatting, lint, types, unit and contract checks, production build, Playwright and Lighthouse. Run `sh tests/container.sh` for the non-root production image smoke test.

After building, run `npx playwright test e2e/study.spec.ts -g "attested signup"` to repeat only the connected worksheet journey. Playwright starts [the integration stack](../deploy/compose.yml) through [tests/backend.sh](../tests/backend.sh), checks the backend contracts, migrates disposable Postgres and cleans up the Compose project on exit. The Next server uses port 3100, the gateway uses 3199 and the model and PDF doubles use 3198.

The doubles supply deterministic answers and grading and render the submitted HTML with Chromium. Live provider availability, physical microphones and speaker output need separate verification. Evaluation accepts plain text up to 8000 bytes. The separate worksheet generator requests 1–50 questions and exports the stored prompts with any available answer key.

### Platform browser journey

Run `bash tests/platform.sh` on a disposable Docker host after installing the Playwright dependencies. It runs the pinned backend’s `deploy/platform/run.sh` with this frontend checkout, real orchestration, workers and PDF renderer, and the harness’s deterministic model provider. Chromium registers an adult account, asks a question, requests two optics problems and parses the downloaded PDF. It then signs out and verifies that reopening the tutor requires authentication. The wrapper removes the stack on exit. To run only the browser against an already running harness, use `PLATFORM_URL=http://127.0.0.1:13000 npx playwright test e2e/worksheet.spec.ts`.

### UI flow audit

[docs/ui-audit/FINDINGS.md](ui-audit/FINDINGS.md) records a Chromium walk of registration, attestation, text and voice tutor, worksheet, PDF download and sign-out against the platform stack at backend `6c2d32a`. Screenshots are in `docs/ui-audit/web/`. Repeat it with `npx playwright test -c playwright.audit.config.ts` while the stack is running. The audit lists 12 defects with no fixes yet. Blocked: voice on the platform stack (F2) fails because the website_backend harness model double has no transcription route, so the fix belongs in that repository. Also blocked: CI on main has failed since `0d2a104` (runs 52589686158 and 52590395095). The upstream contract step compares `contracts/openapi.json` with website_backend `main`, which now differs at line 2295. Moving the pin from `6c2d32a` is a separate task.

## Milestones

- **M0–M2 shipped.** Production checks, guest subject practice, local history and targeted review are available.
- **M3 connected.** Registration, login, logout, text and voice tutor are available. The session relay at `/tutor/stream` forwards validated turns over `/v1/tutor`. The browser retains the conversation ID and event cursor in memory. A reload starts over. Stop closes the stream. The protocol has no cancel frame, so upstream work may still count toward quota.
- **M4 partial.** Sample paper practice and scoring are available. Roadmaps, spaced review, searchable papers and resumable timed assessments remain open.
- **M5 partial.** Text evaluation, annotated PDF download and sharing of sample practice results are available. Rubric views, job cancellation and scoped share revocation remain open.

## Release checks and remaining risks

- Keep the socket schemas and OpenAPI document at the same backend revision. The separate `/v1/tutor/ws` protocol is outside this integration. Test any protocol migration against replay, voice and cancellation before switching endpoints.
- Use HTTPS and disable response buffering for the tutor stream. The browser sends same-origin POSTs. Configure the API and optional socket origin on the Next server.
- Keep guest practice independent of account credentials. Store bounded answer indexes only and handle unavailable storage.
- For M4, cover scheduling, timer boundaries, accessible formula rendering and reload during an assessment. For M5, cover cancellation, failure recovery, share revocation and keyboard use on narrow screens.
