# Screen inventory: web and Android

All screens use the tokens in [`../tokens.json`](../tokens.json) and the components in [`design-system.md`](design-system.md). Screens are grouped by journey. Each screen has an ID (`J#-##`) used in tickets and in Stitch output. ★ marks the thirteen screens generated in [`screens/`](screens/manifest.json) by [`tools/generate-stitch.mjs`](tools/generate-stitch.mjs).

**Platform columns.**

- **Android**: phone (compact width) is the primary target. Tablets and foldables use the medium/expanded layout.
- **Web**: responsive. Desktop (expanded+) uses a sidebar with multi-pane layouts. Mobile web follows the Android phone layout.
- "Same" means the same layout adapted to width. Where the layouts differ, the cell says how.

**Global states.** Every data screen defines these states: loading (skeletons, not spinners), empty, error with retry, and offline. Offline means cached content stays readable and actions that need the network are disabled with a reason.

## J0: App shell and Today

Shared navigation, plus the home screen that every journey starts from.

| ID | Screen | Android | Web | Contents and key states |
|---|---|---|---|---|
| J0-01 | App shell / navigation | Bottom bar: Today, Learn, Tutor, Practice, Review. Global mic FAB. | Sidebar (280px) with the same five sections plus search (⌘K). Rail on medium. | Badges for due cards and pending evaluations. Exam mode hides the shell. |
| J0-02 ★ | Today (home) | Single column of cards | Two columns: plan and continue on the left, due reviews, mastery and upcoming tests on the right | Greeting, streak, days-to-exam chip, Continue learning, Flashcards due, Today's plan (from roadmap), mastery rings by subject, recent evaluation result. Empty state on first day: "Build your plan". |
| J0-03 | Global search | Full-screen search | ⌘K command palette | Searches lessons, PYQs (semantic), flashcards and tutor threads. Results grouped by type. Recent searches. |
| J0-04 | Notifications | List screen | Popover from the bell icon | Review reminders, evaluation ready, test scheduled, streak at risk. |
| J0-05 | Profile and progress | Screen | Page | Mastery by subject and chapter (heatmap), study time by week, test score trend, streak calendar. |

## J1: Onboarding

| ID | Screen | Android | Web | Contents and key states |
|---|---|---|---|---|
| J1-01 | Splash | System splash API, logo only | n/a | Under 1s. Stays dark-themed unless the system is in light mode. |
| J1-02 | Welcome | Three swipeable value cards | Single landing hero with sign-in | Tutor, PYQs, evaluation. "Get started" and "I have an account". |
| J1-03 | Sign in / sign up | Phone OTP first, then Google | Same, plus email magic link | OTP entry with 6 boxes, autofill (SMS Retriever on Android), resend timer, error for wrong code. |
| J1-04 | Exam target | Same | Same | JEE Main only, Main + Advanced, attempt year (2026/2027), class (11, 12, dropper). |
| J1-05 | Study context | Same | Same | Coaching (none, offline, online), medium (English or Hindi), daily study hours slider, preferred time of day. |
| J1-06 | Diagnostic intro | Same | Same | Explains the 20-minute adaptive diagnostic. "Start" or "Skip, I'll start from scratch". |
| J1-07 | Diagnostic test | Uses the assessment shell (J5-04) in "diagnostic" variant: no negative marking shown, adaptive difficulty | Same | 15 to 25 questions, progress by subject, "I don't know this yet" option. |
| J1-08 | Diagnostic result and roadmap preview | Same | Two panes: mastery summary and generated roadmap | Strength and weakness by chapter, generated weekly plan, "Adjust plan". |
| J1-09 | Permissions primer | Mic, notifications, camera, each primed just before the system prompt | Mic and notifications in browser | Each prompt explains its feature. Denial is handled gracefully with a path back from Settings. |
| J1-10 | Voice check | Same | Same | Mic level meter, "Say: what is Newton's second law?", playback speed choice, voice choice. |

## J2: Tutor chat with voice

| ID | Screen | Android | Web | Contents and key states |
|---|---|---|---|---|
| J2-01 | Tutor home / threads | List of threads grouped by subject and date, "New question" button | Left pane of a three-pane layout (threads, conversation, context) | Search threads, pin, delete. Empty state shows starter prompts per subject. |
| J2-02 ★ | Tutor conversation (text) | Full screen. Context chip in the app bar. | Center pane at 720px measure; right pane shows linked lesson and PYQs | Student bubbles, full-width tutor cards with KaTeX steps, action row (Show graph, Similar PYQ, Make flashcard, feedback), suggestion chips, composer with camera, text and mic. States: streaming, stopped, error with retry, rate limited, offline queue. |
| J2-03 | Ask from photo | CameraX capture, crop to question, OCR preview in editable TeX | Upload or paste an image, then the same crop step | Crop handles, "Is this right?" with the recognised question rendered. Lets the student fix the TeX before sending. |
| J2-04 ★ | Voice tutor (live) | Full-screen overlay at elevation 4 | Docked voice panel at the bottom of the conversation (keeps the thread visible) or full screen | Voice orb (listening, thinking, speaking), live caption card, "board" showing the current formula, controls: mute, hold to interrupt, switch to text, end. Session timer. States: connecting, poor network (falls back to push-to-talk), mic denied. |
| J2-05 | Voice session summary | Bottom sheet after ending | Inline card in the thread | Transcript (collapsible), key formulas, "Save as notes", "Make 3 flashcards", "Practice 5 similar". |
| J2-06 | Hint ladder (Socratic mode) | Inline in the conversation | Same | Hint 1, 2, 3, then full solution. Each reveal is a tap. Toggle for "Just show me". |
| J2-07 | Graph / visual | Full-screen sheet | Right pane | Interactive plot (functions, projectile paths), sliders for parameters. |
| J2-08 | Message actions | Long press menu | Hover toolbar | Copy TeX, copy text, report a wrong answer, regenerate, read aloud. |
| J2-09 | Report incorrect answer | Bottom sheet | Dialog | Reason chips (wrong math, wrong concept, unclear), optional note. Confirmation toast. |

## J3: Learn and roadmap

| ID | Screen | Android | Web | Contents and key states |
|---|---|---|---|---|
| J3-01 ★ | Roadmap (by subject) | Segmented control for the subject, vertical node path, expandable chapter | Sidebar of chapters, path in the center, chapter detail pane on the right | Node states: locked, available, in progress, mastered. Weightage chip, lesson list with minutes and PYQ count, Resume. |
| J3-02 | Weekly plan | List grouped by day, drag to reorder | Calendar week view | Lessons, practice and reviews per day. Missed items roll over. "Rebalance plan". |
| J3-03 | Chapter overview | Screen | Page | Concepts, lesson list, mastery for each concept, PYQ frequency by year (bar chart), "Practice chapter", "Ask tutor about this chapter". |
| J3-04 ★ | Lesson reader | Scrolling reader at the `reading` style, sticky progress bar, end-of-section checks | Reader at 720px plus a table of contents sidebar | Text, KaTeX, diagrams, worked examples with the hint ladder, inline "Ask tutor" on selection. Remembers the scroll position. Offline download. |
| J3-05 | Lesson video / animation | Player with chapter markers | Same, picture-in-picture | Captions, 0.75 to 2× speed, notes at a timestamp. |
| J3-06 | Concept check | Inline cards inside the lesson | Same | Two or three quick MCQs. Immediate feedback with an explanation. Feeds mastery. |
| J3-07 | Lesson complete | Full-screen celebration (respects reduced motion) | Modal | Mastery change, cards added to SRS, next lesson, practice PYQs. |
| J3-08 | Mastery detail | Screen | Page | Concept-level mastery with confidence, history line, weakest concepts with "Fix this" actions. |
| J3-09 | Formula sheet | Screen with per-chapter sections, searchable | Page, printable | KaTeX formulas, tap to add to flashcards, offline. |

## J4: PYQ browser

| ID | Screen | Android | Web | Contents and key states |
|---|---|---|---|---|
| J4-01 ★ | PYQ search (semantic) | Search field with filter chips and a results list | Search with a filter sidebar, results list, preview pane | Natural-language or pasted-TeX query, filters (exam, year range, subject, chapter, difficulty, attempt status), match strength, bookmark. Empty result suggests broader filters. |
| J4-02 | Browse by paper | List of years, then papers (Main shifts, Advanced P1/P2) | Grid of papers by year | Paper meta, attempt status, "Take as mock" (opens J5). |
| J4-03 | Browse by chapter | Subject, then chapter list with PYQ counts and frequency sparkline | Tree plus list | Sort by frequency, year, difficulty. |
| J4-04 | Question detail (practice) | Question, options or numeric input, Check | Two columns on wide screens: question left, solution right after submit | Timer (optional), answer entry (MCQ single, MCQ multiple, numeric with a keypad, matrix match), Check, Solution, "Ask tutor", "Similar questions", Bookmark, Add to flashcards. |
| J4-05 | Solution view | Expandable under the question | Right pane | Official answer key, step solution (KaTeX), common mistakes, time-taken comparison, "Explain differently" (opens tutor with context). |
| J4-06 | Similar questions | Horizontal carousel or list | Preview pane list | Semantic neighbours with match strength. |
| J4-07 ★ | Bookmarks and collections | Tabbed list | Page | Custom collections, "Practice collection". |
| J4-08 | Numeric answer keypad | Custom bottom keypad (digits, decimal, minus, backspace) | Physical keyboard plus an on-screen pad | Validates the format (integer or decimal places) as per the question. |

## J5: Assessment

| ID | Screen | Android | Web | Contents and key states |
|---|---|---|---|---|
| J5-01 ★ | Tests hub | Tabs: Recommended, Mocks, Chapter tests, Custom, History | Same, as a grid | Scheduled tests, past attempts with score. |
| J5-02 | Custom test builder | Stepper: subjects, chapters, count, difficulty, time, marking scheme | Single form page with a live summary | Presets: "Weak areas 30 min", "Full Main mock". |
| J5-03 | Test instructions | Screen | Page, styled after the NTA instructions page | Marking scheme, sections, palette legend, "I have read" checkbox, Start. Fullscreen request on web. |
| J5-04 ★ | Test-taking (question) | Exam shell: no nav bar, timer, section tabs, question, options, action bar | NTA-style layout: question on the left, palette grid on the right, actions at the bottom | Question meta and marking, KaTeX stem, options or numeric keypad, Mark for review, Clear, Save & Next. States: last 5 minutes (the timer changes to `warning`, with no animation), autosave indicator, connection lost (keeps running locally and syncs later), app backgrounded (paused only for practice tests). |
| J5-05 | Question palette | Bottom sheet with a 5-column grid by section | Always-visible right column | Answered, not-answered, marked, marked + answered, not-visited, with counts per state. |
| J5-06 | Submit confirmation | Dialog | Dialog | Summary of counts per state, "Return" or "Submit". |
| J5-07 | Result summary | Screen | Page | Score, percentile estimate, accuracy, attempted vs. skipped, time per section, subject breakdown. |
| J5-08 | Attempt analysis | Tabs: Questions, Time, Mistakes | Two panes: question list and detail | Per question: your answer, correct answer, time, solution, "Why I got it wrong" tags (concept, calculation, misread, guess). |
| J5-09 | Mistake log | List filtered by tag and subject | Page | Every wrong answer across tests. "Retry these" builds a custom test. |

## J6: Evaluation upload and annotated review

AI grading of handwritten subjective answers and full answer scripts.

| ID | Screen | Android | Web | Contents and key states |
|---|---|---|---|---|
| J6-01 | Evaluation hub | List of submissions with status (processing, graded, re-check requested) | Table view | Score, date, question set. Empty state explains how evaluation works. |
| J6-02 | New submission: pick question set | Choose an assignment, a PYQ subjective set, or "my own question" | Same | Shows the marking rubric preview where one exists. |
| J6-03 | Capture pages | CameraX multi-page capture with edge detection, auto-crop, page count | Drag-and-drop images or PDF, reorder thumbnails | Retake, reorder, delete page, blur or glare warning, "Page 3 of 5". |
| J6-04 | Map pages to questions | Assign page regions to question numbers (auto-suggested) | Same, with a larger canvas | Required before submit when auto-detection confidence is low. |
| J6-05 | Upload and processing | Progress for upload, then "Reading handwriting", "Grading" | Same | Resumable upload. A notification fires when grading finishes (can take minutes). Error per page with re-upload. |
| J6-06 | Script result summary | Total score, per-question marks, top three improvements | Page with a question list | "Review annotations" for each question. |
| J6-07 ★ | Annotated review | Scan with an annotation overlay (pinch-zoom). Bottom sheet holds the rubric and comments, linked to pins. | Scan on the left (zoom and pan), rubric and comments on the right | Ticks (correct), underline and numbered pins (partial or wrong), margin deductions. Tapping a pin scrolls to its comment and the reverse. Toggle annotations. Typed transcription of the handwriting is available for each step. "Ask tutor about this" and "Request re-check". |
| J6-08 | Re-check request | Bottom sheet | Dialog | Select the step, give a reason, confirm. Status then shows in J6-01. |
| J6-09 | Model solution compare | Side-by-side on tablet/web, tabbed on phone | Side-by-side | The student's steps and the model solution aligned step by step. |

## J7: Flashcards (SRS)

| ID | Screen | Android | Web | Contents and key states |
|---|---|---|---|---|
| J7-01 ★ | Review home | Due count, estimated minutes, Start; decks list with due counts | Same, plus a calendar heatmap | Daily limit status, "All caught up" empty state with the next due time. |
| J7-02 ★ | Review session | Full-screen card. Tap to flip. Four grade buttons with intervals in thumb reach. | Centered card; keys Space (flip) and 1 to 4 (grade) | Progress, deck chip, KaTeX and `\ce{}` rendering, source link, undo the last grade, edit card, suspend. Reduced motion uses a crossfade instead of the flip. |
| J7-03 | Session complete | Screen | Modal | Cards reviewed, retention, time, next due, "Review mistakes again". |
| J7-04 | Deck detail | Card list with search and state (new, learning, review, suspended) | Table | Bulk suspend, move, delete. |
| J7-05 | Card editor | Front and back fields with a TeX toolbar and live KaTeX preview | Split editor with preview | Card types: basic, reverse, cloze. Image attach. Tag by chapter. |
| J7-06 | Auto-generated cards review | List of tutor or lesson suggestions to accept or reject | Same | Accept all, edit before accept. |

## J8: Settings

| ID | Screen | Android | Web | Contents and key states |
|---|---|---|---|---|
| J8-01 | Settings index | Grouped list | Sidebar of sections plus a detail pane | Sections as below. |
| J8-02 ★ | Account | Name, phone, email, linked Google, sign out, delete account (confirm with OTP) | Same | Deleting the account warns about data loss and offers export first. |
| J8-03 | Exam and plan | Target exam, attempt year, daily hours, study days, rebalance | Same | Changes regenerate the roadmap after confirmation. |
| J8-04 | Appearance and reading | Theme (system, dark, light), text size preview with KaTeX sample, reduced motion, high contrast | Same | The live preview shows a solution step at the chosen size. |
| J8-05 | Tutor and voice | Tutor style (Socratic or direct), language (English, Hindi, Hinglish), voice, speech rate, auto-read answers, push-to-talk vs. open mic | Same | "Test voice" button. |
| J8-06 | Flashcards | New cards per day, max reviews, learning steps, desired retention | Same | Resets to defaults with confirmation. |
| J8-07 | Notifications | Review reminder time, streak, evaluation ready, test reminders, quiet hours | Browser push toggles | System permission status with a path to fix it. |
| J8-08 | Downloads and storage | Offline lessons, PYQ packs, cache size, clear cache | Not applicable on web (hidden) | Wi-Fi-only downloads toggle. |
| J8-09 | Privacy and data | Voice recording retention, use of uploads for grading quality, export my data, consent history | Same | Clear explanations. Every toggle can be reversed. |
| J8-10 | Subscription | Plan, renewal, invoices, Play Billing | Plan, Stripe/Razorpay portal link | Restore purchase on Android. |
| J8-11 | Help and feedback | FAQ, contact, report a bug (with logs opt-in), app version | Same | n/a |

## Priority screens (Stitch)

The first eight screens were chosen because they carry the most product risk and the densest use of math rendering. Screens 9 to 13 add the entry screen of each remaining section:

| # | ID | Screen | Why it was chosen |
|---|---|---|---|
| 1 | J0-02 | Today | Entry point; ties the roadmap, SRS and mastery together |
| 2 | J2-02 | Tutor conversation | Core feature; stress test for KaTeX in a chat layout |
| 3 | J2-04 | Voice tutor | New interaction model; needs captions and a board |
| 4 | J3-01 | Roadmap | Shows progression and mastery states |
| 5 | J4-01 | PYQ semantic search | Differentiator; dense result cards with math previews |
| 6 | J5-04 | Test-taking | Highest-stakes screen; must match the CBT conventions students know |
| 7 | J6-07 | Annotated review | Hardest layout: scan, overlay and rubric linked together |
| 8 | J7-02 | Flashcard review | Highest-frequency daily screen |
| 9 | J4-07 | Library (bookmarks and collections) | Entry to saved questions and collections |
| 10 | J3-04 | Lesson reader | Long-form reading with KaTeX, worked examples and concept checks |
| 11 | J5-01 | Tests hub | Entry to mocks, scheduled tests and past attempts |
| 12 | J8-02 | Account | Sign-in methods, data export and account deletion |
| 13 | J7-01 | Flashcards review home | Due count, retention and decks before a review session |
