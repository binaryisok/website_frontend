# JEE study web application

## Release status

The connected registration, tutor and worksheet journey is implemented. The frontend tracks the backend revision in [contracts/revision](../contracts/revision). The build generates the TypeScript API client and socket declarations from that revision and CSS variables from the Stitch export. CI checks the upstream contracts and generated output.

| Area      | Delivered                                                                                                                                                                        | Verification                                                                                                                                                                        |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chat      | Partial answers, ordered event replay, busy and reconnect notices, cancellation and draft recovery                                                                               | Transport and reducer tests, Chromium interruption and truncated response replay                                                                                                    |
| Voice     | Record up to 60 seconds of 16 kHz mono PCM. Send, retry or discard the recording. Pause, resume or stop 24 kHz replies and browser speech. Retry speech from the answer text.    | Unit tests cover PCM scheduling and controls. Chromium covers simulated input, permission denial, empty transcripts, upload retry, playback failure and browser synthesis recovery. |
| Session   | The Next server authenticates the backend WebSocket. Both session cookies are HTTP-only and secure in production. Browser code receives conversation events and status messages. | Chromium checks cookies, storage, DOM, response bodies and outgoing socket frames. The relay rejects cross-site submissions and browser auth frames.                                |
| Worksheet | One signed-in journey from explicit adult confirmation through chat and a text worksheet to an annotated PDF                                                                     | Playwright parses the download and checks the submitted answer and grading feedback.                                                                                                |

### Verification on 29 December 2026

- **Main at 54ded99** passed both jobs on the [first attempt](https://github.com/binaryisok/website_frontend/actions/runs/52557393827). The [ESLint 10 dependency branch](https://github.com/binaryisok/website_frontend/actions/runs/52557808772) failed during installation before tests ran.
- **Voice at 1c56989** passed [verification and platform CI](https://github.com/binaryisok/website_frontend/actions/runs/52558664566). The integration suite uses a simulated microphone and deterministic replies. It checks that retry sends identical audio and that whitespace-only transcription leaves a visible message. Failed recordings stay in page memory for manual retry or discard. Retrying read-aloud uses browser speech synthesis without sending another question.
- **Platform at 6166912** passed the [extended Chromium journey](https://github.com/binaryisok/website_frontend/actions/runs/52559248417) against backend `6c2d32a`. It checks registration, a text answer, two optics questions, the PDF contents and answer key, sign-out and access to the tutor after sign-out.
- **Unverified** areas include live transcription and synthesis providers, physical microphone and speaker output, and browser behavior outside Chromium. The platform journey uses a deterministic model and the real PDF renderer. Voice recovery and annotated answer-script evaluation run in the separate integration suite with provider doubles.

## Reproduce the release checks

Use Node 22, Linux Docker Compose v2 or newer, Git, OpenSSL and Chromium. On Instabox, set `INSTABOX_HEADLESS=1` to match CI screenshot dimensions. Run `npm ci`, `npx playwright install chromium` and `npm test`. The suite covers formatting, lint, types, unit and contract checks, production build, Playwright and Lighthouse. Run `sh tests/container.sh` for the non-root production image smoke test.

After building, run `npx playwright test e2e/study.spec.ts -g "attested signup"` to repeat only the connected worksheet journey. Playwright starts [the integration stack](../deploy/compose.yml) through [tests/backend.sh](../tests/backend.sh), checks the backend contracts, migrates disposable Postgres and cleans up the Compose project on exit. The Next server uses port 3100, the gateway uses 3199 and the model and PDF doubles use 3198.

The doubles supply deterministic answers and grading and render the submitted HTML with Chromium. Live provider availability, physical microphones and speaker output need separate verification. Evaluation accepts plain text up to 8000 bytes. The separate worksheet generator requests 1–50 questions and exports the stored prompts with any available answer key.

### Platform browser journey

Run `bash tests/platform.sh` on a disposable Docker host after installing the Playwright dependencies. It runs the pinned backend’s `deploy/platform/run.sh` with this frontend checkout, real orchestration, workers and PDF renderer, and the harness’s deterministic model provider. Chromium registers an adult account, asks a question, requests two optics problems and parses the downloaded PDF. It then signs out and verifies that reopening the tutor requires authentication. The wrapper removes the stack on exit. To run only the browser against an already running harness, use `PLATFORM_URL=http://127.0.0.1:13000 npx playwright test e2e/worksheet.spec.ts`.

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
