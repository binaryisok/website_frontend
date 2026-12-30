# Web screenshots

Taken at commit `763124199edb27ab4f16104c5bd632668f58d949` (fix: pin the study bar above the safe area and give the study desk the app shell and a landing state) on 2026-12-30.

Every page route of the production build, full page, at desktop 1440×900 and mobile 390×844 CSS pixels, in headless Chromium against the integration stack (`tests/backend.sh`) with its deterministic model double. The two sign-in screens are captured signed out; every other screen is captured signed in with a fresh account, so pages that read browser storage show their empty state. The viewport grows to the page height before each capture, so the fixed bottom navigation appears at the end of the page.

Recapture with `npm run screenshots` (`scripts/screenshots.ts`) on a host with Docker and Chromium. It refuses to run when the app source differs from the commit, builds, replaces these files and rewrites this README. Set `PLATFORM_URL` to capture a stack that is already running.

| Screen                                         | Address                 | Desktop                                  | Mobile                                 |
| ---------------------------------------------- | ----------------------- | ---------------------------------------- | -------------------------------------- |
| Study desk                                     | `/`                     | [1440](desktop/home.png)                 | [390](mobile/home.png)                 |
| Sign in (signed out)                           | `/auth`                 | [1440](desktop/auth.png)                 | [390](mobile/auth.png)                 |
| Create account, age and data step (signed out) | `/auth?mode=register`   | [1440](desktop/auth-register.png)        | [390](mobile/auth-register.png)        |
| Today                                          | `/dashboard`            | [1440](desktop/dashboard.png)            | [390](mobile/dashboard.png)            |
| Tutor                                          | `/tutor`                | [1440](desktop/tutor.png)                | [390](mobile/tutor.png)                |
| Practice: Physics                              | `/practice/physics`     | [1440](desktop/practice-physics.png)     | [390](mobile/practice-physics.png)     |
| Practice: Chemistry                            | `/practice/chemistry`   | [1440](desktop/practice-chemistry.png)   | [390](mobile/practice-chemistry.png)   |
| Practice: Mathematics                          | `/practice/mathematics` | [1440](desktop/practice-mathematics.png) | [390](mobile/practice-mathematics.png) |
| PYQ practice                                   | `/pyq`                  | [1440](desktop/pyq.png)                  | [390](mobile/pyq.png)                  |
| Tests hub                                      | `/assessment`           | [1440](desktop/assessment.png)           | [390](mobile/assessment.png)           |
| Lesson                                         | `/learn`                | [1440](desktop/learn.png)                | [390](mobile/learn.png)                |
| Library                                        | `/library`              | [1440](desktop/library.png)              | [390](mobile/library.png)              |
| Review home                                    | `/review`               | [1440](desktop/review.png)               | [390](mobile/review.png)               |
| Flashcard review session                       | `/review/session`       | [1440](desktop/review-session.png)       | [390](mobile/review-session.png)       |
| Grading                                        | `/evaluate`             | [1440](desktop/evaluate.png)             | [390](mobile/evaluate.png)             |
| Worksheet                                      | `/worksheet`            | [1440](desktop/worksheet.png)            | [390](mobile/worksheet.png)            |
| Account                                        | `/settings`             | [1440](desktop/settings.png)             | [390](mobile/settings.png)             |
| Display settings                               | `/settings/display`     | [1440](desktop/settings-display.png)     | [390](mobile/settings-display.png)     |
| Shared practice result                         | `/share?math2024q2=1`   | [1440](desktop/share.png)                | [390](mobile/share.png)                |
| Retention notice                               | `/retention`            | [1440](desktop/retention.png)            | [390](mobile/retention.png)            |
| Offline page                                   | `/offline`              | [1440](desktop/offline.png)              | [390](mobile/offline.png)              |
| Design system gallery                          | `/design`               | [1440](desktop/design.png)               | [390](mobile/design.png)               |
| Motion audit                                   | `/design/motion`        | [1440](desktop/design-motion.png)        | [390](mobile/design-motion.png)        |
| Not found (404)                                | `/no-such-page`         | [1440](desktop/not-found.png)            | [390](mobile/not-found.png)            |
