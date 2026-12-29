// Screen prompts for generate-stitch.mjs. Kept free of SDK imports so tests can load them.
// Shared visual language, mirrored from tokens.json (dark theme, the default).
export const STYLE = [
  "Visual style: calm dark theme for long study sessions.",
  "Background #0F1115, surfaces #161A20 and #1D222A, 1px borders #2E3540.",
  "Text #E6E8EB primary, #A9B0BB secondary. Primary accent #8AB4FF (calm blue) with text #0B1A33 on primary buttons.",
  "Secondary accent teal #5FD4C4. Success #6FCF97, warning #F2C46D, error #FF8A80.",
  "Subject colors: Physics #7AA7FF, Chemistry #5FD1A7, Mathematics #C59BFF, used only as small chips and progress bars.",
  "Font Inter for UI; math expressions typeset like LaTeX/KaTeX (serif italic variables, proper fractions, integrals, subscripts).",
  "Radius 10px on cards, 14px on sheets, full pill on chips. Generous 16px padding, 4px spacing grid.",
  "No gradients on content, no glow, low visual noise, no stock photos. Indian JEE Main/Advanced context.",
].join(" ");

export const SCREENS = [
  {
    slug: "01-home-today",
    screen: "Home / Today",
    device: "MOBILE",
    prompt:
      "Android home screen 'Today' for a JEE (IIT entrance) study app. Top: greeting 'Good evening, Aarav', streak '12 days', and days-to-exam chip 'JEE Main: 41 days'. " +
      "Card 'Continue learning': lesson 'Rotational Dynamics: Moment of Inertia' with Physics chip and 64% progress bar. " +
      "Card 'Flashcards due': '38 due · ~9 min' with a Start review button. " +
      "Card 'Today's plan' from the roadmap: 3 checklist items (Lesson: Thermodynamics first law, Practice: 15 PYQs on Definite Integrals, Review: Organic named reactions). " +
      "Mastery strip with three subject rings: Physics 58%, Chemistry 71%, Mathematics 49%. " +
      "Bottom navigation with 5 tabs: Today, Learn, Tutor, Practice, Review. Floating mic button for voice tutor. " + STYLE,
  },
  {
    slug: "02-tutor-chat",
    screen: "Tutor chat (text)",
    device: "MOBILE",
    prompt:
      "Android AI tutor chat screen for a JEE study app. Top app bar: 'Tutor' with context chip 'Calculus · Definite Integrals' and a menu. " +
      "Student message bubble: 'Why is the integral of sin x from 0 to pi equal to 2?'. " +
      "Tutor reply in a full-width card (not a bubble) with step-by-step explanation containing typeset math: the integral from 0 to pi of sin x dx = [-cos x] from 0 to pi = -cos(pi) + cos(0) = 2, each step on its own line with a step number. " +
      "Below the reply: small action chips 'Show graph', 'Similar PYQ', 'Make flashcard', and thumbs up/down. " +
      "Suggested follow-up chips above the composer: 'Why not -2?', 'Try a harder one'. " +
      "Composer at bottom: attach image (camera) icon, text field 'Ask anything, or snap a question', and a large mic button to switch to voice. " + STYLE,
  },
  {
    slug: "03-voice-tutor",
    screen: "Voice tutor (live)",
    device: "MOBILE",
    prompt:
      "Android full-screen live voice tutoring mode for a JEE study app. Center: a calm circular voice orb in blue #8AB4FF with subtle concentric rings showing the tutor is speaking; label 'Tutor is explaining…'. " +
      "Above the orb: a live caption card with the last spoken sentence: 'So the net torque is r cross F, and since they are perpendicular, the magnitude is just rF.' with the formula tau = r x F typeset below it. " +
      "A small 'Board' panel at the top shows the equation being written: tau = I alpha. " +
      "Bottom controls row: mute mic, 'Hold to interrupt' large button, switch to text (keyboard icon), and red end-session button. Session timer '07:42' in tabular numerals. " + STYLE,
  },
  {
    slug: "04-lesson-roadmap",
    screen: "Learn: roadmap and lesson",
    device: "MOBILE",
    prompt:
      "Android 'Learn' roadmap screen for a JEE study app. Subject segmented control: Physics, Chemistry, Mathematics (Mathematics selected, purple #C59BFF accent). " +
      "Vertical roadmap of chapters as connected nodes: 'Limits & Continuity' (mastered, check), 'Differentiation' (mastered), 'Applications of Derivatives' (in progress, 62%), 'Indefinite Integrals' (next, unlocked), 'Definite Integrals' (locked), 'Differential Equations' (locked). " +
      "The in-progress chapter is expanded showing its lessons: 'Monotonicity' done, 'Maxima and Minima' current with 'Resume' button, 'Rolle's and LMVT' upcoming; each lesson shows minutes and PYQ count. " +
      "Small weightage chip per chapter like 'JEE Main weight: High'. Bottom navigation with Learn tab selected. " + STYLE,
  },
  {
    slug: "05-pyq-search",
    screen: "PYQ browser with semantic search",
    device: "MOBILE",
    prompt:
      "Android previous-year-questions (PYQ) browser with semantic search for a JEE study app. Search field at top with query 'projectile thrown from a moving train' and a sparkle icon meaning semantic search. " +
      "Filter chips row: 'JEE Advanced', 'JEE Main', '2015–2024', 'Physics', 'Difficulty: Hard', 'Unattempted'. " +
      "Result count '24 similar questions'. Result cards each show: exam and year tag ('JEE Adv 2019 · Paper 1'), topic chip, a two-line question preview including typeset math (like v = u cos theta), a match-strength indicator '92% match', difficulty dots, and state (Solved / Attempted / New). " +
      "One card is bookmarked. Secondary tab bar at top: 'Search', 'By paper', 'By chapter'. " + STYLE,
  },
  {
    slug: "06-assessment-question",
    screen: "Assessment: test-taking",
    device: "MOBILE",
    prompt:
      "Android timed mock test question screen for JEE Main, CBT exam style. Top bar: test name 'JEE Main Mock 07', countdown timer '01:42:18' in tabular numerals, and a question palette button. " +
      "Section tabs: Physics, Chemistry, Mathematics with question counts. Header 'Question 14 · Single correct · +4 / −1'. " +
      "Question body with typeset math: 'If f(x) = integral from 0 to x of t e^{t^2} dt, then f'(1) equals' and four large tappable options (A) e, (B) 2e, (C) e/2, (D) 1 with option B selected in primary blue outline. " +
      "Bottom action bar: 'Mark for review', 'Clear', and primary 'Save & Next'. " +
      "Show a collapsed palette legend dot strip: answered (green), not answered (red), marked (purple), not visited (grey). Distraction-free, no navigation bar. " + STYLE,
  },
  {
    slug: "07-evaluation-review",
    screen: "Evaluation: annotated review",
    device: "MOBILE",
    prompt:
      "Android annotated answer-script review screen showing AI grading of a student's handwritten JEE Advanced subjective solution. " +
      "Top: 'Q3 · Thermodynamics · 6/8 marks' score badge, and a toggle 'Annotations on'. " +
      "Main area: a photo of a handwritten solution on paper (rendered as a light paper page inside the dark UI) with overlay annotations: green check marks next to correct steps, an amber underline with marker '1' on a step with a sign error, and a red margin note '−2: ΔU sign'. " +
      "Bottom sheet (half expanded) titled 'Feedback': rubric list with step-wise marks (Step 1 Correct formula +2, Step 2 Substitution +2, Step 3 Sign of work done −2, Step 4 Final answer +2 follow-through), comment card for marker 1 explaining 'Work done BY the gas is positive in expansion, so ΔU = Q − W' with typeset formula, and buttons 'Ask tutor about this' and 'Request re-check'. " + STYLE,
  },
  {
    slug: "08-flashcard-review",
    screen: "Flashcards: SRS review",
    device: "MOBILE",
    prompt:
      "Android spaced-repetition flashcard review screen for a JEE study app. Top: close icon, progress '12 / 38' with a thin progress bar, and deck chip 'Organic Chemistry · Named reactions'. " +
      "Large centered card showing the flipped answer side: front prompt at top in secondary text 'Product of Cannizzaro reaction of benzaldehyde with conc. NaOH?' and the answer below 'Benzyl alcohol + Sodium benzoate' with the chemical equation 2 C6H5CHO + NaOH -> C6H5CH2OH + C6H5COONa typeset with subscripts. " +
      "Small 'Source: lesson Aldehydes & Ketones' link on card. " +
      "Bottom: four grading buttons in a row with next interval under each: 'Again <1m' (error tone), 'Hard 6m' (warning tone), 'Good 1d' (primary), 'Easy 4d' (success tone). Large tap targets, one-handed reach. " + STYLE,
  },
{
    slug: "09-library-collections",
    screen: "Library: bookmarks and collections",
    device: "MOBILE",
    prompt:
      "Android 'Library' screen for a JEE study app holding saved questions and collections. Top app bar: 'Library' with a search icon and a '+ New collection' text button. " +
      "Tab row: 'Bookmarks', 'Collections', 'Notes', 'Downloads' (Collections selected). " +
      "Grid of collection cards, two columns: 'Weak areas: Rotational motion' (Physics chip, 18 questions, 6 solved, small progress bar), 'Organic conversions' (Chemistry chip, 24 questions), 'Definite Integrals PYQs 2015–2024' (Mathematics chip, 31 questions), 'Mock 07 mistakes' (mixed chips, 12 questions). Each card shows last opened time and a 'Practice' button. " +
      "Below: section 'Recent bookmarks' with three compact rows, each with exam and year tag ('JEE Main 2023 · Shift 2'), a one-line question preview with typeset math (like the integral from 0 to 1 of x e^x dx), and a filled bookmark icon. " +
      "Bottom navigation with 5 tabs: Today, Learn, Tutor, Practice, Review (Practice selected). " + STYLE,
  },
  {
    slug: "10-learn-lesson-reader",
    screen: "Learn: lesson reader",
    device: "MOBILE",
    prompt:
      "Android lesson reader screen for a JEE study app. Top app bar: back arrow, title 'Maxima and Minima', Mathematics chip, bookmark and download-for-offline icons; a thin sticky reading progress bar under the bar at 40%. " +
      "Body in a comfortable reading measure with 1.6 line height: section heading '2. Second derivative test', a short paragraph, then a highlighted definition card with typeset math: if f'(c) = 0 and f''(c) < 0 then f has a local maximum at c. " +
      "A 'Worked example' card: 'Find the local extrema of f(x) = x^3 − 3x + 2' with steps f'(x) = 3x^2 − 3 = 0 so x = ±1, f''(x) = 6x, each step on its own line, and a 'Show hint' ladder button. " +
      "An inline 'Concept check' card with one MCQ and four compact options. A small floating 'Ask tutor' pill appears near a selected sentence. " +
      "Bottom: 'Previous' and primary 'Next section' buttons. " + STYLE,
  },
  {
    slug: "11-assessment-tests-hub",
    screen: "Assessment: tests hub",
    device: "MOBILE",
    prompt:
      "Android 'Tests' hub screen for a JEE study app. Top app bar 'Tests' with a 'Build custom test' primary button. " +
      "Scrollable tab row: 'Recommended', 'Mocks', 'Chapter tests', 'Custom', 'History' (Recommended selected). " +
      "Card 'Scheduled': 'JEE Main Mock 08 · Sunday 9:00 AM · 3 h · 75 questions · 300 marks' with 'View instructions' button and a reminder bell. " +
      "Card 'Recommended for you': 'Weak areas 30 min' preset covering Rotational motion, Chemical equilibrium and Definite integrals, with subject chips and a Start button. " +
      "Section 'Recent attempts' with three rows: 'JEE Main Mock 07 · 182/300 · 94.1 percentile', 'Chapter test: Thermodynamics · 36/48', 'JEE Adv 2019 Paper 1 · 121/180', each with a tiny score trend sparkline and 'Analyse' link. " +
      "Bottom navigation with 5 tabs: Today, Learn, Tutor, Practice, Review (Practice selected). " + STYLE,
  },
  {
    slug: "12-account",
    screen: "Account settings",
    device: "MOBILE",
    prompt:
      "Android 'Account' settings screen for a JEE study app. Top app bar: back arrow and title 'Account'. " +
      "Profile header: initials avatar 'AS', name 'Aarav Sharma', 'Class 12 · JEE Main + Advanced 2027', and an 'Edit' text button. " +
      "Grouped list section 'Sign-in': Phone '+91 98•••• 4210' verified check, Email 'aarav@example.com', 'Google account linked' with an Unlink action. " +
      "Section 'Data': 'Export my data' with a download icon and helper text 'Lessons, tutor threads, evaluations and flashcards as a ZIP'. " +
      "Section 'Session': 'Sign out' row. " +
      "Danger zone card at the bottom with an error-tone outline: 'Delete account' and helper text 'Permanently removes your progress. Export your data first. You will confirm with an OTP.' and an error-tone outlined button. " +
      "Plain, quiet layout with list dividers, no navigation bar. " + STYLE,
  },
  {
    slug: "13-flashcards-review-home",
    screen: "Flashcards: review home",
    device: "MOBILE",
    prompt:
      "Android spaced-repetition 'Review' home screen for a JEE study app. Top: title 'Review' and a settings icon. " +
      "Hero card: '38 cards due · ~9 min' with a large primary 'Start review' button, small text 'Daily limit: 38 of 150 reviews · 12 new cards left'. " +
      "Retention row: '7-day retention 87%' and a 4-week calendar heatmap of review days in teal #5FD4C4 intensities. " +
      "Section 'Decks' list: 'Organic Chemistry · Named reactions' (Chemistry chip, 14 due), 'Physics formulas: Electrostatics' (Physics chip, 9 due), 'Calculus identities' (Mathematics chip, 11 due), 'Inorganic: d-block trends' (Chemistry chip, 4 due), each with new / learning / review counts and a chevron. " +
      "Small 'Suggested cards from tutor: 6 to review' banner with Accept link. " +
      "Bottom navigation with 5 tabs: Today, Learn, Tutor, Practice, Review (Review selected). " + STYLE,
  },
];
