# Design system: JEE study platform

Source of truth: [`../tokens.json`](../tokens.json). This document explains the choices and the rules for using the tokens. Platform mapping lives in [`handoff.md`](handoff.md).

## Principles

1. **Built for four-hour sittings.** Students use this at night, for hours, often on mid-range Android phones. Dark is the default theme. Neither theme uses pure black or pure white, and accents are desaturated so they don't leave afterimages.
2. **Math is the main content.** Body text is sized and spaced so inline KaTeX fractions, limits and superscripts fit without crowding neighbouring lines. Formulas use the same ink color as text and are never color-coded by default.
3. **Color carries meaning, never decoration.** Every hue maps to one job: action (blue), secondary action and listening (teal), correctness (green, amber, red), or subject (Physics, Chemistry, Mathematics). No gradients on content surfaces.
4. **Calm under pressure.** Exam screens remove navigation and decoration, keep the timer legible but not alarming, and never animate while a student is reading a question.
5. **One system, two platforms.** Tokens map 1:1 to Tailwind on web and Material 3 `MaterialTheme` on Android. Component names match across both.

## Color

### Themes

| Role | Dark | Light | Use |
|---|---|---|---|
| `bg` | `#0F1115` | `#FAF8F3` | App background. Light is warm paper to cut glare. |
| `surface` | `#161A20` | `#FFFFFF` | Cards, list rows, message cards (elevation 1) |
| `surface-2` | `#1D222A` | `#F3F1EC` | Composer, menus, raised bars (elevation 2) |
| `surface-3` | `#252B35` | `#EAE7E0` | Dialogs, hover fill (elevation 3) |
| `border` | `#2E3540` | `#DAD6CD` | 1px dividers and card outlines |
| `border-strong` | `#7C8594` | `#7C8594` | Input and control outlines, focused containers (3:1 or more) |
| `text` | `#E6E8EB` | `#1C1F24` | Primary text and math ink |
| `text-2` | `#A9B0BB` | `#4A5260` | Secondary text, metadata |
| `text-3` | `#8E949E` | `#5B6472` | Hints and placeholders only; never body copy |
| `primary` / `on-primary` | `#8AB4FF` / `#0B1A33` | `#2F5BD3` / `#FFFFFF` | Main action, links, selection, tutor "speaking" |
| `secondary` / `on-secondary` | `#5FD4C4` / `#06302B` | `#0E7368` / `#FFFFFF` | Secondary emphasis, voice "listening" |
| `success` | `#6FCF97` | `#1C7549` | Correct, mastered, answered |
| `warning` | `#F2C46D` | `#8C5D00` | Partial credit, "hard", due soon |
| `error` | `#FF8A80` | `#BC342A` | Wrong, deductions, destructive actions |

Each status color has a `*-container` tint for backgrounds (for example a deduction row uses `error-container` with `error` text).

### Measured contrast (WCAG 2.x)

Ranges are the lowest and highest ratio across `bg`, `surface`, `surface-2` and `surface-3`. `tests/contrast.test.ts` recomputes every pair from `tokens.json` and fails below 4.5:1 for text or 3:1 for the focus ring, `border-strong` and the question palette states.

| Pair | Dark | Light |
|---|---|---|
| text on surfaces | 11.6 to 15.4 | 13.4 to 16.5 |
| text-2 on surfaces | 6.5 to 8.7 | 6.4 to 7.9 |
| text-3 on surfaces | 4.7 to 6.2 | 4.8 to 6.0 |
| primary on surfaces | 6.8 to 9.0 | 4.8 to 5.9 |
| secondary / success / warning / error on surfaces | 6.2 to 11.6 | 4.6 to 5.7 |
| subject colors on surfaces | 6.0 to 10.0 | 4.5 to 6.1 |
| on-primary / on-secondary / on-error on their fill | 8.3 / 8.0 / 7.5 | 5.9 / 5.7 / 5.7 |
| status text on its `*-container` | 7.1 to 9.2 | 4.8 to 5.0 |
| focus-ring on surfaces (3:1 needed) | 6.8 to 9.0 | 4.8 to 5.9 |
| border-strong on surfaces (3:1 needed) | 3.8 to 5.1 | 3.0 to 3.7 |
| palette-state colors on surfaces (3:1 needed) | 3.8 to 9.9 | 3.0 to 6.1 |
| math text on `math.highlight` over `bg`, `surface`, `surface-2`, `math.block-bg` | 7.3 to 11.9 | 4.5 to 14.8 |

All text pairs pass AA (4.5:1). The audit on 29 December 2026 found dark `text-3` at 3.8:1 on `surface-3` and the light secondary, success, warning, error and Chemistry colors between 3.9:1 and 4.4:1 on `surface-2`, `surface-3` and their containers. Dark `text-3` now uses `neutral.400` and those light colors are darker by about 8% luminance. `text-disabled` (2.1 to 3.1) is exempt as inactive UI and must not carry information. A second audit on 30 December 2026 checked the non-text colors against WCAG 1.4.11. `border-strong` measured 1.5 to 2.0, so text inputs, whose outline is their only boundary, could not be found; both themes now use `neutral.500`. Light `palette-state.not-visited` (2.5 to 3.1) also moved to `neutral.500`. Light `math.highlight` dropped from 12% to 8% primary because `math.annotation` on it fell to 4.3:1 over `surface-2` and `math.block-bg`. `border` (1.2 to 1.5) stays a decorative divider, so no input or control may use it as its only outline. Text on the browser `selection` tint is not covered, since the highlight is a transient user action. Primary text in dark mode sits near 15:1 on purpose. Pure white on black (21:1) causes halation for astigmatic readers during long sessions.

### Subject colors

| Subject | Dark | Light |
|---|---|---|
| Physics | `#7AA7FF` | `#2B5FD9` |
| Chemistry | `#5FD1A7` | `#157455` |
| Mathematics | `#C59BFF` | `#7A3FD1` |

Use subject colors only for small identifiers: chips, a 3px leading bar on cards, progress fills, mastery rings, roadmap node rings. Never use them for large fills or body text. Always show the subject name next to the color, since Physics blue sits close to `primary`.

### Domain color sets

- **Grading** (`grade.*`): `correct`, `partial`, `wrong`, `ai-note`, plus `paper` for the scan backdrop. Each annotation pairs its color with a glyph (✓, ~, ✗, numbered pin), so meaning never relies on hue alone.
- **SRS** (`srs.*`): Again → error, Hard → warning, Good → primary, Easy → success.
- **Question palette** (`palette-state.*`): answered, not-answered, marked, not-visited. These follow the NTA CBT convention students already know. Palette cells also differ by shape: answered is filled, not-answered is outlined, marked carries a corner dot.
- **Voice** (`voice.*`): listening (teal), speaking (blue), thinking (neutral).

## Typography

**Families.** Inter for UI and prose, with `cv11` and `ss01` enabled so `1`, `l` and `I` stay distinct next to formulas. KaTeX's bundled fonts handle math. JetBrains Mono, always tabular (`tnum`), handles timers, scores, marks and numeric answer entry. Noto Sans Devanagari is in the fallback stack for Hindi-medium content.

| Token | Size / line height (px) | Weight | Use |
|---|---|---|---|
| `display` | 40 / 48 | 600 | Score reveal, onboarding hero |
| `headline-lg` | 32 / 40 | 600 | Web page titles |
| `headline` | 26 / 34 | 600 | Mobile screen titles, section heads |
| `title-lg` | 21 / 28 | 600 | Card titles, dialog titles |
| `title` | 18 / 26 | 600 | List headers, lesson section titles |
| `title-sm` | 16 / 24 | 600 | Row titles, button text on large buttons |
| `reading` | 17 / 29 | 400 | **Lessons, tutor answers, solutions, questions** |
| `body` | 16 / 26 | 400 | General UI copy |
| `body-sm` | 14 / 22 | 400 | Metadata, secondary descriptions |
| `label` | 14 / 20 | 500 | Buttons, tabs, chips |
| `label-sm` | 12 / 16 | 500 | Badges, small chips, overlines |
| `caption` | 12 / 18 | 400 | Timestamps, footnotes |
| `numeric-lg` | 24 / 32 mono | 500 | Timers, score totals |
| `numeric` | 14 / 20 mono | 500 | Marks, intervals, counts |

Android uses the same numbers in `sp`. Web uses `rem` (px ÷ 16). Text must reflow up to 200% font scale. The question and option layouts on the assessment screen are tested at 1.3× because many students raise system font size.

**Reading measure.** Long-form content is capped at `layout.reading-max-width` (720px, about 70 characters). On phones the gutter is 16px.

## Math rendering (KaTeX)

KaTeX's default 1.21em scale overpowers Inter. These tokens fix that and keep formulas calm:

| Token | Value | Rule |
|---|---|---|
| `math.inline-scale` | 1.1em | `.katex { font-size: 1.1em }` |
| `math.display-scale` | 1.2em | `.katex-display > .katex { font-size: 1.2em }` |
| `math.min-reading-line-height` | 1.6 | Any container holding inline math needs at least this line height. `reading` uses 1.7. |
| `math.display-margin-y` | 16px | Vertical margin around display math |
| `math.display-padding-x` | 16px | Display blocks scroll horizontally inside this padding |
| `math.step-gap` | 12px | Gap between numbered solution steps |
| `color.*.math.ink` | = `text` | KaTeX inherits `currentColor`; never hard-code black |
| `color.*.math.highlight` | primary at 15% (dark) or 8% (light) | Background on the term the tutor or voice is currently explaining; radius `xs` |
| `color.*.math.annotation` | warning hue | Used via `\color` for terms the tutor calls out. At most one highlighted term per step. |
| `color.*.math.error` | error hue | `errorColor` option for unparsable TeX |

Rules:

- **Overflow.** Wide display math never wraps or shrinks below 1em. It scrolls horizontally inside its block, with a fade on the trailing edge to signal more content. Inline math that overflows a phone line gets promoted to display.
- **Chemistry.** Use the `mhchem` extension (`\ce{}`) for equations and states.
- **Numbered steps.** Solutions render as a list. Each step has a `label-sm` step number in `text-3`, then the expression, then an optional one-line `body-sm` reason.
- **Android.** Render with KaTeX inside a single pooled WebView per screen, or with server-side KaTeX → SVG for lists such as search results and flashcards, where creating a WebView per row is too costly. Both paths read the same color and scale tokens.
- **Selection and copy.** Copy places the TeX source on the clipboard, so students can paste it into the tutor.

## Spacing and layout

There is a 4px base grid, and token keys are multiples of 4 (`space.4` = 16px). `space.0.5` = 2px is reserved for optical nudges.

| Context | Value |
|---|---|
| Screen gutter | 16 (compact), 24 (medium), 32 (expanded+) |
| Card padding | `space.4` (16) |
| Between cards in a list | `space.3` (12) |
| Between sections | `space.8` (32) |
| Inline icon to label | `space.2` (8) |
| Minimum touch target | 48 × 48 dp (exam options and SRS buttons use 56) |

Breakpoints follow Android WindowSizeClass, so both platforms share a vocabulary: compact < 600, medium 600–839, expanded 840–1199, large 1200+. Navigation is a bottom bar on compact, a rail on medium, and a 280px sidebar on expanded and larger.

## Radius

| Token | px | Use |
|---|---|---|
| `xs` | 4 | Math highlight, annotation pins, inline code |
| `sm` | 6 | Inputs, small buttons, question palette cells |
| `md` | 10 | Cards, buttons, tutor message cards |
| `lg` | 14 | Bottom sheets (top corners), dialogs, flashcards |
| `xl` | 20 | Composer, hero cards |
| `full` | 9999 | Chips, FAB, avatars, voice orb |

## Elevation

Shadows don't show up on dark backgrounds. Dark theme expresses elevation through a lighter surface plus a 1px border. Light theme uses a white surface with soft shadows.

| Level | Dark | Light | Use |
|---|---|---|---|
| 0 | `bg` | `bg` | Page |
| 1 | `surface` + border | `surface` + 1dp shadow | Cards, list rows |
| 2 | `surface-2` + border + small shadow | 3dp shadow | Composer, sticky bars, menus |
| 3 | `surface-3` + strong border + medium shadow | 6dp shadow | Dialogs, bottom sheets |
| 4 | `surface-3` + strong border + large shadow | 8dp shadow | Voice overlay, toasts |

Keep content at elevation 1 or below. Never stack more than two levels on one screen.

## Motion

| Token | Value | Use |
|---|---|---|
| `fast` | 120ms | Press, hover, toggle |
| `base` | 200ms | Chip select, fades, tab indicator |
| `slow` | 320ms | Sheets, page transitions |
| `deliberate` | 480ms | Mastery ring fill, roadmap node unlock |
| `flip` | 360ms | Flashcard flip (Y-axis, `standard` easing) |
| `voice-pulse` | 1600ms | Voice orb breathing loop while idle |

Easing: `standard` (0.2, 0, 0, 1) by default, `decelerate` for entering, `accelerate` for exiting, `linear` only for progress, timers and audio levels.

Rules:

- **Exam mode.** The only motion allowed is the timer tick and the 120ms option-select feedback.
- **Streaming tutor text.** Append whole tokens with no per-character typewriter effect. Render KaTeX only once an expression closes, and show the raw TeX in `text-3` until then, so formulas don't flicker.
- **Voice orb.** Amplitude follows the real audio level. When idle, the orb uses the slow `voice-pulse` loop at no more than 4% scale change.
- **Reduced motion.** This applies when the web setting `prefers-reduced-motion` is on, or when Android `ANIMATOR_DURATION_SCALE` is 0. All movement becomes a 120ms opacity fade, the flashcard flip becomes a crossfade, the voice orb becomes static level bars, and tutor streaming reveals one sentence at a time.

## States

State layers are overlays in the content color at these opacities: hover 8%, focus 12%, pressed 12%, dragged 16%. Disabled content uses 38% opacity and disabled containers 12%. The focus ring is 2px `focus-ring` with a 2px offset, and it is always visible on keyboard focus (web) and D-pad focus (Android TV and Chromebooks).

## Core components

Names are shared across web and Android.

- **Button**: filled (primary), tonal (`primary-container`), outlined, text. Height 40, or 48 for primary actions on mobile. Radius `md`.
- **Chip**: filter, input, suggestion. Height 32, radius `full`. Subject chips carry a 8px subject-colored dot.
- **Card**: elevation 1, radius `md`, padding 16. An optional 3px leading subject bar.
- **TutorMessage**: student messages are right-aligned bubbles (`primary-container`, radius `lg`, max 80% width). Tutor messages are full-width cards with no bubble, so math has the full measure, followed by an action row (Show graph, Similar PYQ, Make flashcard, feedback).
- **Composer**: elevation 2, radius `xl`. It holds an attach/camera button, the text field and a 48dp mic button that becomes send when text is present.
- **VoiceOrb**: 160dp circle in `voice.*` colors. A caption card sits above it and a control row below.
- **MathBlock**: display math container with horizontal scroll and a trailing fade. Background `math.block-bg`, radius `sm`.
- **QuestionCard**: meta row (exam, year, marks scheme), stem in `reading`, options as 56dp rows with letter badges.
- **PaletteGrid**: 5-column grid of 40dp cells, radius `sm`, using `palette-state` colors and shapes.
- **AnnotationPin**: 20dp numbered circle in a `grade.*` color, linked to a feedback row.
- **Flashcard**: radius `lg`, elevation 1, minimum height 60% of the viewport. Grading buttons sit at the bottom inside thumb reach.
- **MasteryRing**: 4dp stroke, subject color on a `border` track, with a `numeric` percentage in the center.
- **RoadmapNode**: 32dp circle with states locked (`text-disabled`), available (outlined subject color), in progress (partial ring), and mastered (filled with a check).

## Iconography and imagery

Use Material Symbols Rounded at weight 400 and optical size 24 (20 in dense rows), on both platforms. Do not use stock photography. Illustrations, if any, are single-color line art in `text-3`. Scanned answer scripts render on `grade.paper`. In dark theme, scans are dimmed to 88% brightness so a white page doesn't flash in a dark room.

## Accessibility checklist

- All text pairs meet 4.5:1 and non-text UI meets 3:1 (figures above).
- Color is never the only signal. Grading, palette and SRS states each pair color with a glyph, shape or label.
- Math exposes accessible text through KaTeX `output: "htmlAndMathml"` on web and a spoken TeX description as `contentDescription` on Android.
- Voice mode always shows live captions and offers a text fallback.
- Layouts are tested at 200% text (web) and font scale 1.3 to 2.0 (Android).
