# Applied Stitch screens: web and Android

This file maps each Stitch screen in [`screens/manifest.json`](screens/manifest.json) to the code that implements it on web and on Android, and lists what each implementation still lacks. Screen IDs and contents come from [`screens.md`](screens.md). Component names come from [`design-system.md`](design-system.md).

**Revisions read.**

- Web: this repository at `77f6633` (main), after the Today home screen, optimistic tutor sending, the offline tutor queue, UI flow audit round seven (no new defect) and the motion audit page. Paths are relative to the repository root.
- Android: [binaryisok/5thbrain-android](https://github.com/binaryisok/5thbrain-android/tree/9f8d2ef80c157bdb6ac1f5d61a8ea78c6ea9c074) at `9f8d2ef` (main), not re-read in this refresh. Paths are relative to `app/src/main/java/dev/fifthbrain/`. Defect IDs `A-xx` refer to that repository's [Android UI flow audit](https://github.com/binaryisok/5thbrain-android/blob/9f8d2ef80c157bdb6ac1f5d61a8ea78c6ea9c074/docs/ui-audit/android.md). Web defect IDs `Fxx` refer to [`docs/ui-audit/FINDINGS.md`](../docs/ui-audit/FINDINGS.md).
- Contracts: website_backend OpenAPI pinned in [`contracts/revision`](../contracts/revision) (`444dd2c`). It has auth (including email verification, email change and password reset), account, tutor (including listing, reading and deleting sessions and their messages), jobs, evaluations, PDFs, usage, analytics, admin, status and health endpoints only. No lesson, roadmap, question search, bookmark, test, attempt or flashcard endpoint exists, so screens that need them run on bundled data or are not built.

**Status values.**

- **Applied**: a route follows the screen's layout with the design tokens, and a test checks the result. The listed gaps are content the screen shows but the product cannot supply yet.
- **Partial**: a route or composable covers some of the screen, but its layout or key controls depart from the reference.
- **None**: no screen implements it. The cell names the nearest code, if any.

## Summary

| #   | Slug                        | ID    | Screen                   | Web                                        | Web status | Android                               | Android status |
| --- | --------------------------- | ----- | ------------------------ | ------------------------------------------ | ---------- | ------------------------------------- | -------------- |
| 1   | `01-home-today`             | J0-02 | Today                    | `/dashboard`, `components/Today.tsx`       | Applied    | none                                  | None           |
| 2   | `02-tutor-chat`             | J2-02 | Tutor conversation       | `/tutor`, `components/Tutor.tsx`           | Partial    | `Tutor.kt` `Tutor`                    | Partial        |
| 3   | `03-voice-tutor`            | J2-04 | Voice tutor (live)       | voice controls inside `components/Tutor.tsx` | Partial    | voice controls inside `Tutor.kt`      | None           |
| 4   | `04-lesson-roadmap`         | J3-01 | Roadmap                  | none                                       | None       | none (`Learn.kt` is a topic form)     | None           |
| 5   | `05-pyq-search`             | J4-01 | PYQ semantic search      | none (`/pyq` is one sample question)       | None       | none                                  | None           |
| 6   | `06-assessment-question`    | J5-04 | Test-taking              | `/practice/[subject]`, `Practice.tsx`      | Partial    | none                                  | None           |
| 7   | `07-evaluation-review`      | J6-07 | Annotated review         | `/evaluate`, `components/EvaluationResult.tsx` | Partial    | none (`Grading.kt` is text grading)   | None           |
| 8   | `08-flashcard-review`       | J7-02 | Flashcard review session | `/review/session`, `components/Flashcards.tsx` | Applied    | `Review.kt` `Review`                  | Partial        |
| 9   | `09-library-collections`    | J4-07 | Library                  | `/library`, `components/Library.tsx`       | Applied    | none (`Library.kt` holds flashcards)  | None           |
| 10  | `10-learn-lesson-reader`    | J3-04 | Lesson reader            | `/learn`, `components/Learn.tsx`           | Applied    | none                                  | None           |
| 11  | `11-assessment-tests-hub`   | J5-01 | Tests hub                | `/assessment`, `components/Assessment.tsx` | Applied    | none (`Study.kt` `Assessment` is Worksheets) | None    |
| 12  | `12-account`                | J8-02 | Account                  | `/settings`, `components/Account.tsx`      | Applied    | `AccountPanel.kt` `AccountPanel`      | Partial        |
| 13  | `13-flashcards-review-home` | J7-01 | Review home              | `/review`, `components/History.tsx`        | Applied    | `Library.kt` `Library` and `Review.kt` | Partial       |

Web applies 7 screens and covers 4 more in part. Android covers 4 screens in part and has nothing for the other 9.

`e2e/applied.spec.ts` compares each of the 7 applied web screens with a committed full-page screenshot at 390 × 884 (mobile), 768 × 1024 (tablet), 1024 × 768 (tablet landscape) and 1280 × 800 (desktop), checks that none scrolls sideways, and fails if the Applied rows in this summary and the routes it captures differ.

**Tablet layout.** From Tailwind's `md` breakpoint (768 px), Library, Tests and Review widen their column from 576 px to 768 px and the study bar tabs follow it (`StudyNav` `wide`). Library shows three collection cards per row, Tests shows mock and chapter test cards two per row, and Review shows decks two per row. The Learn progress bar and Previous and Next buttons line up with the 720 px reader instead of overhanging it by 16 px or sitting 16 px inside it. Account drops the base `main` margin from 640 px, so its sticky app bar starts at the top as on phones. The study bar stays a bottom bar at every width; the medium-width rail and the 280 px expanded sidebar in `design-system.md` are not built, because they would change every study page, not just these five.

## Shared shell and components

These gaps affect every screen, so the per-screen sections do not repeat them.

**Navigation (J0-01).** The reference shows a bottom bar with Today, Learn, Tutor, Practice and Review, and a floating mic button.

- Web: `components/StudyNav.tsx` renders the five-tab bottom bar on `/dashboard`, `/tutor`, `/worksheet`, `/library`, `/assessment` and `/review`. Practice opens `/pyq`. `components/AppShell.tsx` wraps every page in the root layout and adds a command palette (Ctrl+K or Cmd+K, or `?` outside a text field) over 11 pages, plus `g` then a letter to open a page; the commands and key handling live in `lib/shell.ts`, and `e2e/shell.spec.ts` covers them. Gaps: `/learn`, `/pyq`, `/practice/[subject]` and `/review/session` do not show the bar, and there is no global mic button, no 280 px desktop sidebar or medium-width rail, and no badges for due reviews or pending evaluations. The palette opens pages only; it does not search lessons, PYQs, flashcards or tutor threads as global search (J0-03) asks, and it has no entry for `/settings/display`.
- Android: `Study.kt` `StudyTabs` is a top tab row with Library, Learn, Assessment, Tutor and Account (A-01). Gaps: no bottom bar, no mic button, no Today or Review destination. Sign-in lands on Worksheets (A-02).

**Core components from design-system.md.**

| Component     | Web                                                                                    | Android                                                              |
| ------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Card          | `.panel` class in `app/globals.css`                                                    | `StudyCard.kt` `StudyCard` (surface-2, 14 dp, no border: A-16)       |
| Chip          | `.chip` class in `app/globals.css`                                                     | Material chips inline; no shared subject chip                        |
| TutorMessage  | `components/TutorLog.tsx`                                                              | `Tutor.kt` bubble and answer card                                    |
| Composer      | `.composer` form in `components/Tutor.tsx`                                             | `Tutor.kt` composer                                                  |
| MathBlock     | `components/Answer.tsx` (KaTeX MathML) and the lesson renderer in `components/Learn.tsx` | none: answers are plain text (A-10)                                |
| MasteryRing   | `MasteryRing` in `components/Today.tsx`, not a shared component                        | none                                                                 |
| QuestionCard  | option panels in `components/Practice.tsx`                                             | `Remote.kt` `QuestionBody`, not reachable from navigation (A-03)     |
| VoiceOrb      | none                                                                                   | none                                                                 |
| PaletteGrid   | none                                                                                   | none                                                                 |
| AnnotationPin | none                                                                                   | none                                                                 |
| Flashcard     | `.flashcard` card in `components/Flashcards.tsx`                                       | `Review.kt` `ReviewCard`, without the card surface (A-22)            |
| RoadmapNode   | none                                                                                   | none                                                                 |

**Global states.** screens.md asks every data screen for skeleton loading, empty, error with retry and offline states.

- Web: every route with a `loading.tsx` shows a skeleton from `components/RouteSkeleton.tsx` while it loads, and every route has an error boundary from `components/RouteError.tsx` with Try again or Reload page; `lib/routes.ts` names each page and its skeleton shape. `/learn` and `/review/session` also show an in-page skeleton until browser storage is read. Empty states on `/library`, `/learn`, `/review` and `/review/session` use the line drawings in `components/EmptyState.tsx`. The service worker (`app/sw.js/route.ts`) caches the shell and serves `/offline` (`app/offline/page.tsx`) when a navigation fails. The tutor also watches the browser's online state and queues typed questions while offline (see J2-02). Gaps: other cached pages do not disable network actions with a reason while offline, and pages built on browser storage show a denied-storage notice instead.
- Android: spinners only (A-18).

**Display and tokens.** On web, `/settings/display` (`components/DisplaySettings.tsx`, `lib/preferences.ts`) sets theme, text size and reduced motion for every screen in this browser; screenshot baselines use the defaults. The ESLint rule in `eslint/design-tokens.mjs` fails the lint on raw colours in `app/`, `components/` and `lib/`, so the "design tokens" part of the Applied status is now checked for every screen, not only those with their own token test. `/design/motion` (`components/MotionAudit.tsx`, inventory in `lib/motionAudit.ts`) lists the 8 animations and transitions the app ships, including the tutor turn entrance, the account sheet and the flashcard flip, against the reduced-motion rule; `tests/motion-audit.test.ts` fails when `app/globals.css` gains a motion the inventory does not list.

## 1. Today (`01-home-today`, J0-02)

**Web: Applied.** Route `/dashboard`, file `components/Today.tsx`, with the view model in `lib/today.ts` built from `lib/lessons.ts`, `lib/review.ts` and `lib/history.ts`. It follows the reference: a graduation cap and the title Today, a greeting by the hour of the day ("Good morning", "Good afternoon", "Good evening"), a JEE Main chip, a Continue learning card for the Maxima and Minima lesson with its subject chip and chapter progress bar, a Flashcards due card with "N due · ~N min" and Start review (or "All caught up" and Open review), Today's plan as a Lesson, Practice and Review checklist, and Subject mastery rings in blue, teal and amber. On the first day, with no lesson opened and no set attempted, a "Build your plan" empty state replaces the cards. From 1024 px the cards sit in two columns: continue and plan on the left, flashcards due and mastery on the right. Cards that share a row stretch to the same height, so both columns keep a 16 px gap. `tests/today.test.ts` covers `lib/today.ts` and rejects ad-hoc colours, `e2e/today.spec.ts` covers the states, links, token colours and the desktop columns, and `e2e/applied.spec.ts` and `e2e/visual.spec.ts` hold the screenshots with the clock fixed at 19:00 IST.

Gaps:

- No student name in the greeting, no streak and no days-to-exam count in the chip. The backend has no profile, exam date or activity history.
- Continue learning always opens the one bundled lesson, because there are no lesson or progress endpoints.
- Flashcards due counts missed practice questions under the browser-local schedule (see J7-02).
- Today's plan is built from the lesson, the next unstarted practice set and the due reviews, because no roadmap exists (J3-01). Its header links to PYQ practice instead of a roadmap.
- The rings show the latest practice score per set, not subject mastery, and use primary, secondary and warning, as the generated CSS has no subject colour variables yet.
- No recent evaluation result and no upcoming tests.
- No floating mic button (see the shared shell, J0-01).

**Android: None.** No Today screen exists (A-02). The default page is `Library.kt` `Library`, headed "JEE study", which holds flashcards.

## 2. Tutor conversation (`02-tutor-chat`, J2-02)

**Web: Partial.** Route `/tutor`, file `components/Tutor.tsx` (rendered by `app/tutor/page.tsx`), with `components/TutorLog.tsx`, `components/Answer.tsx`, `components/TutorSuggestions.tsx`, `components/TutorExport.tsx`, `components/TutorOffline.tsx`, `components/useTutorFocus.ts` and the socket modules `lib/socket/transport.ts`, `lib/socket/state.ts`, `lib/socket/outbox.ts` and `lib/socket/browser.ts`. Tests: `e2e/tutor.spec.ts`, `e2e/states.spec.ts`, `e2e/accessibility.spec.ts`, `e2e/keyboard.spec.ts`, `e2e/transcript.spec.ts`, `e2e/visual.spec.ts`, `tests/socket.test.ts`, `tests/phase.test.ts`, `tests/keyboard.test.ts`, `tests/transcript.test.ts`, `tests/tutor-states.test.ts`, `tests/tutor-send.test.ts`, `tests/outbox.test.ts` and `e2e/offline-queue.spec.ts`. Student bubbles, full-width answer cards with typeset math, streaming, stop (also Escape in the composer, which returns focus to the question field), slow-response, error with retry and reconnect states are in place. Once a turn has finished, Export Markdown and Export PDF save the conversation in page memory (`lib/transcript.ts`, PDF through `POST /v1/pdfs`, formulas as LaTeX source). The empty and error states in `components/TutorStates.tsx` use the reference's message card (surface, 1 px strong border, radius md): the empty conversation is a titled card, a failed turn shows its message on the `error-container` tint beside an error glyph, and a failed session check keeps the Tutor app bar and shows a card with the glyph, the error, Try again as the primary button and Return to sign in. `tests/tutor-states.test.ts` and `e2e/states.spec.ts` check the structure and that the colours resolve to the token variables. A sent question shows in the conversation at once, marked as sending, and the composer clears. If a typed question fails before the tutor accepts it, the turn is removed, the draft comes back, the status line shows the error and Retry question sends it again. While the browser is offline, a "You are offline" message card in the same style lists up to 5 queued typed questions, each with Remove, and they go out in order on reconnect.

Gaps:

- The header chip shows the subject or the email and links to `/settings`. It is not a context chip with a menu; its dot is a neutral `text-3` status mark (F11 fixed).
- No action row under answers: Show graph, Similar PYQ, Make flashcard and feedback are missing. The backend has no endpoints for graphs, similar questions, flashcards or feedback.
- The chips above the composer (`FollowUps`) are links to PYQ practice, worksheets and evaluation, not suggested follow-up questions.
- The composer has no camera or attach button (J2-03 is not built). Send, Dictate and Record voice are separate pill buttons; the reference has one mic button that turns into Send.
- No thread list (J2-01) and no desktop three-pane layout with the linked lesson and PYQs. A reload starts a new conversation. The pinned OpenAPI now lists, reads and deletes tutor sessions and their messages, so a thread list and reload restore wait on frontend work only; the linked lessons and PYQs still have no endpoint.
- No rate-limited state.
- The offline queue lives in page memory, so a reload while offline drops it. Voice recordings are not queued, and Record voice stays enabled offline; a recording sent offline fails with Retry upload.

**Android: Partial.** `Tutor.kt` `Tutor`, connected through `TutorSocket.kt`, with saved sessions in `SavedSessions.kt`. The student bubble, answer card and composer shape match the reference.

Gaps: answers are plain text with no math, numbered steps or action row (A-10). The composer has a focus underline and floating label and no camera button (A-07). There is no Stop while streaming, no retry on a failed turn, and errors show raw codes (A-08). The empty conversation has no starter prompts or suggestion chips (A-09). The title is an in-content heading, not an app bar with a context chip (A-11).

## 3. Voice tutor (`03-voice-tutor`, J2-04)

**Web: Partial.** Voice runs inside the tutor conversation in `components/Tutor.tsx`, using `lib/socket/voice.ts`, `lib/socket/audio.ts` and `components/VoiceNotes.tsx`. Tests: `tests/voice.test.ts`, the voice cases in `e2e/tutor.spec.ts` and `e2e/security.spec.ts`. It records up to 60 s of PCM, sends it as a turn, plays the reply with pause, resume and stop, and falls back to browser speech. The behaviour matches push-to-talk; the screen layout does not.

Gaps:

- No voice orb with listening, thinking and speaking states, no live caption card and no board showing the current formula.
- No mute, Hold to interrupt or End controls. Recording is start, stop, send or discard.
- The timer counts the recording, not the session. The recording bar in `components/VoiceNotes.tsx` uses the token track and fill (F7 fixed) but is not a level meter.
- No docked voice panel or full-screen mode, and no connecting or poor-network state. The backend's live voice socket (`/v1/tutor/ws`) is outside the current integration.
- Voice does not work on the platform stack because the backend harness has no transcription route (F2, blocked in website_backend).

**Android: None.** `Tutor.kt` records audio and plays the reply inline ("Finish and send", "Play reply"). No overlay, orb, caption card, board or session timer exists, and recording shows no level, timer or limit (A-13).

## 4. Roadmap (`04-lesson-roadmap`, J3-01)

**Web: None.** The Learn tab opens the lesson reader at `/learn` directly. No subject switch, chapter path, node states, weightage chip or lesson list exists. The backend has no lesson or roadmap endpoint.

**Android: None.** `Learn.kt` `Learn` is a "Study topics" form that drafts a tutor question (A-34).

## 5. PYQ semantic search (`05-pyq-search`, J4-01)

**Web: None.** `/pyq` (`app/pyq/page.tsx`, `components/Paper.tsx`, `lib/pyq.ts`) shows one bundled sample question with a score and a share link (`/share`). There is no search field, no filter chips, no result list, no match strength and no Search, By paper and By chapter tabs. The backend has no question search endpoint, although the platform's question bank has pgvector search.

**Android: None.** `Remote.kt` `RemoteStudy` can list questions from a v2 study API, but no navigation reaches it (A-03) and it has no search.

## 6. Test-taking (`06-assessment-question`, J5-04)

**Web: Partial.** Route `/practice/[subject]`, file `components/Practice.tsx`, with `lib/practice.ts` and `lib/questions.ts`. Tests: `e2e/practice.spec.ts`, `e2e/visual.spec.ts` and `tests/practice.test.ts`. It shows the question meta, a typeset stem in the reading style, options as full-width panels and a bottom action bar with Check answer.

Gaps:

- It is untimed practice, not an exam shell. No timer or last-5-minutes warning, no section tabs and no marking line.
- No Mark for review, Clear or Save & Next. Check answer shows the result at once.
- No question palette (J5-05), no numeric keypad (J4-08) and no submit confirmation (J5-06).
- No autosave indicator or connection-lost state. Results stay in browser storage only. The backend has no assessment or attempt endpoint.

**Android: None.** `Remote.kt` can open an assessment and its questions, but no navigation reaches it (A-03) and there is no exam shell.

## 7. Annotated review (`07-evaluation-review`, J6-07)

**Web: Partial.** Route `/evaluate`, files `app/evaluate/page.tsx` and `components/EvaluationResult.tsx`, with `lib/evaluation.ts`. Tests: `tests/evaluation.test.ts`, `e2e/evaluation.spec.ts` and `e2e/study.spec.ts`. The page takes a plain-text answer script of up to 8000 bytes, splits it into up to 8 questions and grades each in its own job. Each result follows the Stitch layout: a question chip and a status chip that pairs a glyph with its label (✓ Graded, ✗ Not graded, – Not answered), the submitted answer as a bordered page in the reading style, then a Feedback card with an "AI grader" label and a full-width "Ask tutor about this" link to `/tutor`. Grading colours use their web stand-ins (`success`, `error`) from `docs/design-system-usage.md`. Grade and Retry grading mark the question Waiting to grade at once and roll back if the request fails (`lib/optimistic.ts`). Printing or saving as PDF keeps only the Results section, on paper colours with a page footer (`tests/print.test.ts`).

Gaps:

- The evaluation API accepts text and returns one feedback string per question, so there is no scan, `grade.paper` backdrop, annotation overlay, numbered pins, margin deductions, step-wise rubric with marks, pin-to-comment linking, transcription or "Annotations on" toggle.
- No "Request re-check": the backend has no re-check endpoint.
- "Ask tutor about this" opens `/tutor` without the question, because the tutor page takes no starting prompt.
- No marks in the question chip and no subject dot: the grader returns neither a score nor a subject.

**Android: None.** `Grading.kt` `Grading` submits a question and worked answer as text and polls the result. The screen is unthemed and errors are not marked (A-27).

## 8. Flashcard review session (`08-flashcard-review`, J7-02)

**Web: Applied.** Route `/review/session`, file `components/Flashcards.tsx`, with `lib/flashcards.ts`. Tests: `tests/flashcards.test.ts`, `e2e/flashcards.spec.ts`, `e2e/keyboard-journey.spec.ts` (reached through the command palette, Space to flip, 3 to grade) and `e2e/applied.spec.ts`. Start review on `/review` opens it. Each card is a missed question from the latest practice result: the top bar has a close button, a progress bar and the done count, then a subject dot and "Subject · Topic" chip, and a card (radius `lg`, `border-strong`) with the prompt. Show answer or Space flips it to the correct choice, the worked solution in a bordered box and a source link to the practice set. Again, Hard, Good and Easy sit in a bottom bar with their next interval (<1m, 6m, 1d and 4d for a new card) and keys 1 to 4. Again sends the card to the back of the session. The other grades schedule it in this browser (`jee.review.v1`), so `/review` counts it as scheduled until it is due, and the session resumes after a reload. Undo last grade restores the card and its schedule entry. The flip uses `duration.flip` and becomes a crossfade with reduced motion. The `srs.*` colours equal `error`, `warning`, `primary` and `success` in both themes, so the buttons use those classes.

Gaps:

- Cards are the missed multiple-choice questions, with the correct choice as the answer. The backend has no flashcard or spaced-repetition endpoint, so there are no authored cards, no sync across devices and no edit or suspend.
- Prompts and answers are plain text from the bundled sets, so the session has no KaTeX or `\ce{}` rendering yet.
- The session complete screen (J7-03) shows the cards reviewed, the Again count and the next due time, without retention or time spent.
- A deck row on `/review` still retries its missed questions as multiple choice in `components/Practice.tsx`. There is no deck detail (J7-04).

**Android: Partial.** `Review.kt` `Review` and `ReviewCard` show a prompt, Reveal answer, and Again or Good, scheduled by `Schedule.kt`. Gaps: no card surface, grade buttons sit inline instead of in thumb reach, two grades instead of four, no progress (A-22). Save failure text is not in the error colour (A-24). Leaving the tab discards the review (A-26). No flip or crossfade.

## 9. Library (`09-library-collections`, J4-07)

**Web: Applied.** Route `/library`, file `components/Library.tsx`, with `lib/library.ts`. Tests: `tests/library.test.ts`, `e2e/library.spec.ts`, which check that cards, the selected tab and the focused search field resolve to token variables, and `e2e/applied.spec.ts`. The search field has a leading search icon and a primary border while focused, as in the design.

Gaps:

- The Bookmarks and Notes tabs show a "not available yet" empty state with its line drawing. The backend has no bookmark, collection or notes endpoint.
- Collections are generated from practice sets, missed questions and the sample paper. No "New collection", last-opened time or recent bookmarks.
- Downloads is left out on the web by design (offline storage is Android only).

**Android: None.** `Library.kt` holds personal flashcards, worksheet topics and saved tutor sessions. It shares the name but not the purpose. Its title uses the web page title size (A-21) and saved sessions is a bare text link (A-25).

## 10. Lesson reader (`10-learn-lesson-reader`, J3-04)

**Web: Applied.** Route `/learn`, file `components/Learn.tsx`, with `lib/lessons.ts`. Tests: `tests/learn.test.ts`, `e2e/learn.spec.ts` and `e2e/applied.spec.ts`. It shows one bundled lesson (Maxima and Minima) with sections, typeset math, a theorem card, worked examples with their exam label and a bordered hint row, an inline concept check, a progress bar, Previous and Next, and Ask tutor. From 1280 px wide a Contents sidebar (`layout.sidebar-width`, 280 px) sits beside the 720 px reader, marks the current section and opens any section.

Gaps:

- One bundled lesson. The backend has no lesson endpoint. A lesson with no sections shows a "No sections yet" empty state, which no route reaches until lessons come from the backend.
- No bookmark, no offline download and no Ask tutor on a text selection.
- The hint is one step, not the full hint ladder (J2-06). Between 840 px (`breakpoint.expanded`) and 1280 px the sidebar is hidden, because the body column in `app/layout.tsx` is too narrow for 280 px plus 720 px.

**Android: None.** `Remote.kt` can open a lesson from the v2 study API, but no navigation reaches it (A-03, A-34).

## 11. Tests hub (`11-assessment-tests-hub`, J5-01)

**Web: Applied.** Route `/assessment`, file `components/Assessment.tsx`, with `lib/assessment.ts`. Tests: `tests/assessment.test.ts`, `e2e/assessment.spec.ts` and `e2e/applied.spec.ts`. Tabs are Recommended, Mocks, Chapter tests, Custom and History.

Gaps:

- No Scheduled card, reminder bell or "Build custom test". The Custom tab says the feature is not available yet. The backend has no test, schedule or attempt endpoint.
- Attempts keep only the latest score per set, so there are no score trends or sparklines.
- The desktop grid layout from screens.md is not built.

**Android: None.** The Assessment tab (`Study.kt` `Assessment`) is the Worksheets request screen with an Answer grading switch (A-05, A-06).

## 12. Account (`12-account`, J8-02)

**Web: Applied.** Route `/settings`, file `components/Account.tsx`, with `lib/account.ts` and `app/settings/export/route.ts`. The sticky app bar, truncated profile line, grouped danger zone and the confirmation as a phone bottom sheet with a Close button follow the reference. Tests: `tests/account.test.ts`, `e2e/account.spec.ts`, `e2e/privacy.spec.ts` and `e2e/applied.spec.ts`.

Gaps:

- No name, phone, linked Google account or Edit. `/v1/auth/me` returns only email, role and plan, so initials come from the email.
- Export downloads `account.json`, not a ZIP.
- Deletion is confirmed with the password because the backend has no OTP.
- No settings index (J8-01). Display settings live at `/settings/display`, linked from the study desk footer, not from this page.

**Android: Partial.** `AccountPanel.kt` `AccountPanel`, with `Privacy.kt`. Sign-in, registration with the 18+ toggle, export, sign-out and deletion with a destructive confirmation are in place (A-28, A-29 and A-30 fixed). Gaps: no profile card with initials or plan, no name, phone or Google link. The email field has no email keyboard or autofill and the password has no reveal (A-31). "Signed in as" uses the teal secondary colour (A-32). The blocked-account notice keeps the old layout (A-33).

## 13. Review home (`13-flashcards-review-home`, J7-01)

**Web: Applied.** Route `/review`, file `components/History.tsx`, with `lib/review.ts`. Tests: `tests/review.test.ts`, `e2e/review.spec.ts` and `e2e/applied.spec.ts`. It shows the title in a sticky app bar on the page background, as in the reference, then the due card with count and minutes, Start review (which opens the J7-02 session at `/review/session`), Latest accuracy and the Decks list. Graded cards count as scheduled, not due, until their interval passes. "Nothing to review yet" and "All caught up" use the `review-empty` and `review-done` drawings. Printing keeps the due summary, accuracy text and decks without the controls.

Gaps:

- Decks are practice sets and due items are missed questions. The backend has no flashcard or spaced-repetition endpoint.
- No 7-day retention figure or 4-week heatmap, because results have no dates. Accuracy over the latest results replaces them.
- No settings icon, daily limit or suggested-cards banner. "All caught up" names the next due time only for cards graded in a review session.

**Android: Partial.** `Library.kt` shows a Review cards button and `Review.kt` shows "All caught up" when nothing is due. Gaps: no due count or minutes before starting and no next due time (A-23). No decks list, accuracy or heatmap.

## Screens without Stitch output

screens.md lists about 75 screens; Stitch generated the 13 above. Web routes that implement unlisted screens: `/` (study desk with the quick practice sets, `app/page.tsx`), `/auth` (J1-03, `app/auth/Auth.tsx`), `/worksheet` (generated worksheets, `app/worksheet/page.tsx`), `/settings/display` (J8-04 in part: theme, text size and reduced motion, without the KaTeX preview or high contrast, `components/DisplaySettings.tsx`), `/offline` (offline fallback, `app/offline/page.tsx`), `/design` (component gallery, `components/Gallery.tsx`), `/design/motion` (motion audit, `components/MotionAudit.tsx`), `/share` (share pages) and `/retention` (privacy notice). The command palette in `components/AppShell.tsx` covers the page-navigation part of J0-03. They are not mapped here because there is no Stitch reference to compare them with.
