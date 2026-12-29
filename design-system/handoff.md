# Engineering handoff: tokens to Tailwind and Compose

[`../tokens.json`](../tokens.json) is the source of truth, and the values below are copied from it. If they ever disagree, tokens.json wins and this file has to be updated. Design rationale is in [`design-system.md`](design-system.md). The screen list is in [`screens.md`](screens.md).

## Naming map

The same semantic name is used on every surface:

| tokens.json | CSS variable | Tailwind class | Compose |
|---|---|---|---|
| `color.{theme}.bg` | `--color-bg` | `bg-bg` | `colorScheme.background` |
| `color.{theme}.surface` | `--color-surface` | `bg-surface` | `colorScheme.surface`, `surfaceContainerLow` |
| `color.{theme}.surface-2` | `--color-surface-2` | `bg-surface-2` | `colorScheme.surfaceContainer` |
| `color.{theme}.surface-3` | `--color-surface-3` | `bg-surface-3` | `colorScheme.surfaceContainerHigh`, `surfaceContainerHighest` |
| `color.{theme}.border` | `--color-border` | `border-border` | `colorScheme.outlineVariant` |
| `color.{theme}.border-strong` | `--color-border-strong` | `border-border-strong` | `colorScheme.outline` |
| `color.{theme}.text` | `--color-text` | `text-fg` | `colorScheme.onBackground`, `onSurface` |
| `color.{theme}.text-2` | `--color-text-2` | `text-fg-2` | `colorScheme.onSurfaceVariant` |
| `color.{theme}.text-3` | `--color-text-3` | `text-fg-3` | `StudyTheme.colors.text3` |
| `color.{theme}.primary` / `on-primary` | `--color-primary` / `--color-on-primary` | `bg-primary text-on-primary` | `primary` / `onPrimary` |
| `color.{theme}.primary-container` / `on-…` | `--color-primary-container` / `--color-on-primary-container` | `bg-primary-container` | `primaryContainer` / `onPrimaryContainer` |
| `color.{theme}.secondary` / `on-…` / `-container` | `--color-secondary…` | `bg-secondary` | `secondary` / `onSecondary` / `secondaryContainer` |
| `color.{theme}.error` / `on-error` / `error-container` | `--color-error…` | `text-error` | `error` / `onError` / `errorContainer` |
| `color.{theme}.success`, `warning`, `info` (+ containers) | `--color-success…` | `text-success` | `StudyTheme.colors.success…` |
| `color.{theme}.subject.*` | `--color-physics` etc. | `text-physics` | `StudyTheme.colors.physics` |
| `color.{theme}.math.*` | `--math-*` | used only in KaTeX CSS | `StudyTheme.colors.mathInk` etc. |
| `color.{theme}.grade.*`, `srs.*`, `palette-state.*`, `voice.*` | `--grade-*`, `--srs-*`, `--pal-*`, `--voice-*` | `bg-grade-correct` etc. | `StudyTheme.colors.*` |

Text colors use the `fg` prefix in Tailwind because `text-text` reads badly.

## Web: CSS variables and Tailwind

Theme switching works through CSS variables on `<html data-theme="dark|light">`. Dark is the default, and `prefers-color-scheme` picks the initial value when the user chose "System". Colors are stored as space-separated RGB channels so Tailwind opacity modifiers work (`bg-primary/10`).

### `src/styles/tokens.css`

```css
:root,
[data-theme="dark"] {
  color-scheme: dark;
  --color-bg: 15 17 21;               /* #0F1115 */
  --color-surface: 22 26 32;          /* #161A20 */
  --color-surface-2: 29 34 42;        /* #1D222A */
  --color-surface-3: 37 43 53;        /* #252B35 */
  --color-border: 46 53 64;           /* #2E3540 */
  --color-border-strong: 61 69 82;    /* #3D4552 */
  --color-text: 230 232 235;          /* #E6E8EB */
  --color-text-2: 169 176 187;        /* #A9B0BB */
  --color-text-3: 124 133 148;        /* #7C8594 */
  --color-text-disabled: 85 93 105;   /* #555D69 */
  --color-primary: 138 180 255;       /* #8AB4FF */
  --color-on-primary: 11 26 51;       /* #0B1A33 */
  --color-primary-container: 26 39 66;      /* #1A2742 */
  --color-on-primary-container: 185 209 255;/* #B9D1FF */
  --color-secondary: 95 212 196;      /* #5FD4C4 */
  --color-on-secondary: 6 48 43;      /* #06302B */
  --color-secondary-container: 19 48 45;    /* #13302D */
  --color-success: 111 207 151;       /* #6FCF97 */
  --color-success-container: 21 41 31;      /* #15291F */
  --color-warning: 242 196 109;       /* #F2C46D */
  --color-warning-container: 46 38 20;      /* #2E2614 */
  --color-error: 255 138 128;         /* #FF8A80 */
  --color-on-error: 58 11 7;          /* #3A0B07 */
  --color-error-container: 51 25 26;        /* #33191A */
  --color-info: 138 180 255;          /* #8AB4FF */
  --color-focus: 138 180 255;         /* #8AB4FF */
  --color-physics: 122 167 255;       /* #7AA7FF */
  --color-chemistry: 95 209 167;      /* #5FD1A7 */
  --color-maths: 197 155 255;         /* #C59BFF */
  --pal-answered: 111 207 151;        /* #6FCF97 */
  --pal-not-answered: 255 138 128;    /* #FF8A80 */
  --pal-marked: 197 155 255;          /* #C59BFF */
  --pal-not-visited: 124 133 148;     /* #7C8594 */
  --voice-listening: 95 212 196;      /* #5FD4C4 */
  --voice-speaking: 138 180 255;      /* #8AB4FF */
  --voice-thinking: 169 176 187;      /* #A9B0BB */
  --grade-paper: 237 234 227;         /* #EDEAE3 */
  --math-ink: rgb(var(--color-text));
  --math-highlight: rgb(138 180 255 / 0.15);
  --math-annotation: rgb(var(--color-warning));
  --math-block-bg: rgb(var(--color-surface));
  --scan-filter: brightness(0.88);
  --shadow-1: none;
  --shadow-2: 0 2px 6px rgb(0 0 0 / 0.30);
  --shadow-3: 0 8px 24px rgb(0 0 0 / 0.40);
  --shadow-4: 0 16px 40px rgb(0 0 0 / 0.50);
}

[data-theme="light"] {
  color-scheme: light;
  --color-bg: 250 248 243;            /* #FAF8F3 */
  --color-surface: 255 255 255;       /* #FFFFFF */
  --color-surface-2: 243 241 236;     /* #F3F1EC */
  --color-surface-3: 234 231 224;     /* #EAE7E0 */
  --color-border: 218 214 205;        /* #DAD6CD */
  --color-border-strong: 191 186 176; /* #BFBAB0 */
  --color-text: 28 31 36;             /* #1C1F24 */
  --color-text-2: 74 82 96;           /* #4A5260 */
  --color-text-3: 91 100 114;         /* #5B6472 */
  --color-text-disabled: 142 148 158; /* #8E949E */
  --color-primary: 47 91 211;         /* #2F5BD3 */
  --color-on-primary: 255 255 255;
  --color-primary-container: 232 239 253;   /* #E8EFFD */
  --color-on-primary-container: 36 73 176;  /* #2449B0 */
  --color-secondary: 15 127 115;      /* #0F7F73 */
  --color-on-secondary: 255 255 255;
  --color-secondary-container: 226 244 241; /* #E2F4F1 */
  --color-success: 30 127 79;         /* #1E7F4F */
  --color-success-container: 227 243 234;   /* #E3F3EA */
  --color-warning: 154 103 0;         /* #9A6700 */
  --color-warning-container: 251 240 217;   /* #FBF0D9 */
  --color-error: 194 54 43;           /* #C2362B */
  --color-on-error: 255 255 255;
  --color-error-container: 251 230 227;     /* #FBE6E3 */
  --color-info: 47 91 211;
  --color-focus: 47 91 211;
  --color-physics: 43 95 217;         /* #2B5FD9 */
  --color-chemistry: 23 128 94;       /* #17805E */
  --color-maths: 122 63 209;          /* #7A3FD1 */
  --pal-answered: 30 127 79;
  --pal-not-answered: 194 54 43;
  --pal-marked: 122 63 209;
  --pal-not-visited: 142 148 158;
  --voice-listening: 15 127 115;
  --voice-speaking: 47 91 211;
  --voice-thinking: 91 100 114;
  --grade-paper: 255 255 255;
  --math-highlight: rgb(47 91 211 / 0.12);
  --scan-filter: none;
  --shadow-1: 0 1px 2px rgb(28 31 36 / 0.06), 0 1px 3px rgb(28 31 36 / 0.04);
  --shadow-2: 0 2px 8px rgb(28 31 36 / 0.08);
  --shadow-3: 0 8px 24px rgb(28 31 36 / 0.12);
  --shadow-4: 0 16px 40px rgb(28 31 36 / 0.16);
}

:root {
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-decelerate: cubic-bezier(0.05, 0.7, 0.1, 1);
  --ease-accelerate: cubic-bezier(0.3, 0, 0.8, 0.15);
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 120ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 120ms !important;
    transition-property: opacity, color, background-color, border-color !important;
  }
}
```

The `grade.correct/partial/wrong/ai-note` and `srs.*` colors are aliases of success, warning, error and primary in both themes. Define them as `--grade-correct: var(--color-success);` and so on, rather than duplicating the hex values.

### `tailwind.config.ts` (Tailwind v3.4)

```ts
import type { Config } from "tailwindcss";

const c = (v: string) => `rgb(var(${v}) / <alpha-value>)`;

export default {
  darkMode: ["selector", '[data-theme="dark"]'],
  content: ["./src/**/*.{ts,tsx,html,mdx}"],
  theme: {
    screens: { md: "600px", lg: "840px", xl: "1200px", "2xl": "1600px" }, // compact is the default
    colors: {
      transparent: "transparent",
      current: "currentColor",
      bg: c("--color-bg"),
      surface: { DEFAULT: c("--color-surface"), 2: c("--color-surface-2"), 3: c("--color-surface-3") },
      border: { DEFAULT: c("--color-border"), strong: c("--color-border-strong") },
      fg: { DEFAULT: c("--color-text"), 2: c("--color-text-2"), 3: c("--color-text-3"), disabled: c("--color-text-disabled") },
      primary: { DEFAULT: c("--color-primary"), container: c("--color-primary-container") },
      "on-primary": { DEFAULT: c("--color-on-primary"), container: c("--color-on-primary-container") },
      secondary: { DEFAULT: c("--color-secondary"), container: c("--color-secondary-container") },
      "on-secondary": c("--color-on-secondary"),
      success: { DEFAULT: c("--color-success"), container: c("--color-success-container") },
      warning: { DEFAULT: c("--color-warning"), container: c("--color-warning-container") },
      error: { DEFAULT: c("--color-error"), container: c("--color-error-container") },
      "on-error": c("--color-on-error"),
      info: c("--color-info"),
      focus: c("--color-focus"),
      physics: c("--color-physics"),
      chemistry: c("--color-chemistry"),
      maths: c("--color-maths"),
      grade: { correct: c("--color-success"), partial: c("--color-warning"), wrong: c("--color-error"), note: c("--color-primary"), paper: c("--grade-paper") },
      srs: { again: c("--color-error"), hard: c("--color-warning"), good: c("--color-primary"), easy: c("--color-success") },
      pal: { answered: c("--pal-answered"), "not-answered": c("--pal-not-answered"), marked: c("--pal-marked"), "not-visited": c("--pal-not-visited") },
      voice: { listening: c("--voice-listening"), speaking: c("--voice-speaking"), thinking: c("--voice-thinking") },
    },
    fontFamily: {
      sans: ["Inter", "Noto Sans", "Noto Sans Devanagari", "system-ui", "sans-serif"],
      mono: ["JetBrains Mono", "Roboto Mono", "ui-monospace", "monospace"],
      math: ["KaTeX_Main", "Latin Modern Math", "STIX Two Math", "serif"],
    },
    fontSize: {
      // [size, { lineHeight, letterSpacing, fontWeight }] from tokens.json `type`
      display:       ["2.5rem",    { lineHeight: "3rem",     letterSpacing: "-0.5px",  fontWeight: "600" }],
      "headline-lg": ["2rem",      { lineHeight: "2.5rem",   letterSpacing: "-0.25px", fontWeight: "600" }],
      headline:      ["1.625rem",  { lineHeight: "2.125rem", fontWeight: "600" }],
      "title-lg":    ["1.3125rem", { lineHeight: "1.75rem",  fontWeight: "600" }],
      title:         ["1.125rem",  { lineHeight: "1.625rem", fontWeight: "600" }],
      "title-sm":    ["1rem",      { lineHeight: "1.5rem",   letterSpacing: "0.1px", fontWeight: "600" }],
      reading:       ["1.0625rem", { lineHeight: "1.8125rem" }],
      body:          ["1rem",      { lineHeight: "1.625rem" }],
      "body-sm":     ["0.875rem",  { lineHeight: "1.375rem", letterSpacing: "0.1px" }],
      label:         ["0.875rem",  { lineHeight: "1.25rem",  letterSpacing: "0.1px", fontWeight: "500" }],
      "label-sm":    ["0.75rem",   { lineHeight: "1rem",     letterSpacing: "0.3px", fontWeight: "500" }],
      caption:       ["0.75rem",   { lineHeight: "1.125rem", letterSpacing: "0.2px" }],
      "numeric-lg":  ["1.5rem",    { lineHeight: "2rem",     fontWeight: "500" }],
      numeric:       ["0.875rem",  { lineHeight: "1.25rem",  fontWeight: "500" }],
    },
    spacing: {
      0: "0", 0.5: "2px", 1: "4px", 2: "8px", 3: "12px", 4: "16px", 5: "20px",
      6: "24px", 8: "32px", 10: "40px", 12: "48px", 16: "64px", 20: "80px",
      px: "1px",
    },
    borderRadius: { none: "0", xs: "4px", sm: "6px", md: "10px", lg: "14px", xl: "20px", full: "9999px" },
    boxShadow: { none: "none", 1: "var(--shadow-1)", 2: "var(--shadow-2)", 3: "var(--shadow-3)", 4: "var(--shadow-4)" },
    transitionDuration: { 0: "0ms", fast: "120ms", base: "200ms", slow: "320ms", deliberate: "480ms", flip: "360ms" },
    transitionTimingFunction: {
      standard: "var(--ease-standard)", decelerate: "var(--ease-decelerate)",
      accelerate: "var(--ease-accelerate)", linear: "linear",
    },
    zIndex: { base: "0", sticky: "10", nav: "20", sheet: "30", dialog: "40", toast: "50", voice: "60" },
    extend: {
      maxWidth: { reading: "720px", content: "1200px" },
      minHeight: { touch: "48px" },
      minWidth: { touch: "48px" },
      width: { sidebar: "280px", rail: "80px" },
      opacity: { hover: "0.08", focus: "0.12", pressed: "0.12", dragged: "0.16", disabled: "0.38" },
    },
  },
  plugins: [],
} satisfies Config;
```

Notes:

- `theme.colors`, `spacing` and `fontSize` replace the Tailwind defaults on purpose, so off-system values like `text-gray-500` or `p-7` fail at build time. Add `extend` entries only after design signs off.
- Apply tabular numerals with a utility: `.tabular { font-feature-settings: "tnum" 1, "lnum" 1; }`. Apply Inter features on `body`: `font-feature-settings: "cv11" 1, "ss01" 1;`.
- On Tailwind v4, put the same values in `@theme { --color-bg: rgb(var(--color-bg)); ... }` inside the CSS file. The variable names stay the same.
- Elevation recipe: level 1 is `bg-surface border border-border shadow-1`, level 2 is `bg-surface-2 border border-border shadow-2`, level 3 is `bg-surface-3 border border-border-strong shadow-3`. In light theme the borders are optional, so drop them on cards whose shadow already separates them.

### KaTeX CSS

```css
.katex { font-size: 1.1em; color: var(--math-ink); }                  /* math.inline-scale */
.katex-display { margin: 16px 0; padding: 0 16px; overflow-x: auto; overflow-y: hidden;
  background: var(--math-block-bg); border-radius: 6px;
  mask-image: linear-gradient(to right, #000 calc(100% - 24px), transparent); }
.katex-display > .katex { font-size: 1.2em; }                         /* math.display-scale */
.prose-math { line-height: 1.7; }                                     /* reading */
.math-hl { background: var(--math-highlight); border-radius: 4px; padding: 0 2px; }
```

Remove the trailing mask once the block is scrolled to the end, using a scroll listener that toggles a class. Render options: `{ output: "htmlAndMathml", throwOnError: false, errorColor: "rgb(var(--color-error))", strict: "ignore", trust: false }`, with `mhchem` loaded. `trust: false` matters because tutor output and OCR text are untrusted input.

## Android: Compose MaterialTheme

There are three layers. M3 `ColorScheme`, `Typography` and `Shapes` cover the standard roles. A `StudyTheme` CompositionLocal carries the extended tokens that M3 has no slot for. Spacing and motion live in plain objects.

### `ui/theme/Color.kt`

```kotlin
// Dark
val Bg_Dark = Color(0xFF0F1115);       val Surface_Dark = Color(0xFF161A20)
val Surface2_Dark = Color(0xFF1D222A); val Surface3_Dark = Color(0xFF252B35)
val Border_Dark = Color(0xFF2E3540);   val BorderStrong_Dark = Color(0xFF3D4552)
val Text_Dark = Color(0xFFE6E8EB);     val Text2_Dark = Color(0xFFA9B0BB)
val Text3_Dark = Color(0xFF7C8594);    val TextDisabled_Dark = Color(0xFF555D69)
val Primary_Dark = Color(0xFF8AB4FF);  val OnPrimary_Dark = Color(0xFF0B1A33)
val PrimaryContainer_Dark = Color(0xFF1A2742); val OnPrimaryContainer_Dark = Color(0xFFB9D1FF)
val Secondary_Dark = Color(0xFF5FD4C4); val OnSecondary_Dark = Color(0xFF06302B)
val SecondaryContainer_Dark = Color(0xFF13302D)
val Success_Dark = Color(0xFF6FCF97);  val SuccessContainer_Dark = Color(0xFF15291F)
val Warning_Dark = Color(0xFFF2C46D);  val WarningContainer_Dark = Color(0xFF2E2614)
val Error_Dark = Color(0xFFFF8A80);    val OnError_Dark = Color(0xFF3A0B07)
val ErrorContainer_Dark = Color(0xFF33191A)
val Physics_Dark = Color(0xFF7AA7FF);  val Chemistry_Dark = Color(0xFF5FD1A7); val Maths_Dark = Color(0xFFC59BFF)

// Light
val Bg_Light = Color(0xFFFAF8F3);      val Surface_Light = Color(0xFFFFFFFF)
val Surface2_Light = Color(0xFFF3F1EC); val Surface3_Light = Color(0xFFEAE7E0)
val Border_Light = Color(0xFFDAD6CD);  val BorderStrong_Light = Color(0xFFBFBAB0)
val Text_Light = Color(0xFF1C1F24);    val Text2_Light = Color(0xFF4A5260)
val Text3_Light = Color(0xFF5B6472);   val TextDisabled_Light = Color(0xFF8E949E)
val Primary_Light = Color(0xFF2F5BD3); val OnPrimary_Light = Color(0xFFFFFFFF)
val PrimaryContainer_Light = Color(0xFFE8EFFD); val OnPrimaryContainer_Light = Color(0xFF2449B0)
val Secondary_Light = Color(0xFF0F7F73); val OnSecondary_Light = Color(0xFFFFFFFF)
val SecondaryContainer_Light = Color(0xFFE2F4F1)
val Success_Light = Color(0xFF1E7F4F); val SuccessContainer_Light = Color(0xFFE3F3EA)
val Warning_Light = Color(0xFF9A6700); val WarningContainer_Light = Color(0xFFFBF0D9)
val Error_Light = Color(0xFFC2362B);   val OnError_Light = Color(0xFFFFFFFF)
val ErrorContainer_Light = Color(0xFFFBE6E3)
val Physics_Light = Color(0xFF2B5FD9); val Chemistry_Light = Color(0xFF17805E); val Maths_Light = Color(0xFF7A3FD1)
val MarkedViolet_Light = Color(0xFF7A3FD1)
```

### `ColorScheme` mapping

| M3 role | Dark | Light | Token |
|---|---|---|---|
| `primary` / `onPrimary` | `Primary_Dark` / `OnPrimary_Dark` | `Primary_Light` / `OnPrimary_Light` | primary / on-primary |
| `primaryContainer` / `onPrimaryContainer` | `PrimaryContainer_Dark` / `OnPrimaryContainer_Dark` | `…_Light` | primary-container |
| `secondary` / `onSecondary` | `Secondary_Dark` / `OnSecondary_Dark` | `…_Light` | secondary |
| `secondaryContainer` / `onSecondaryContainer` | `SecondaryContainer_Dark` / `Secondary_Dark` | `SecondaryContainer_Light` / `Secondary_Light` | secondary-container |
| `tertiary` / `onTertiary` | `Maths_Dark` / `Bg_Dark` | `Maths_Light` / `Color.White` | palette violet (marked-for-review, rare accents) |
| `background` / `onBackground` | `Bg_Dark` / `Text_Dark` | `Bg_Light` / `Text_Light` | bg / text |
| `surface` / `onSurface` | `Surface_Dark` / `Text_Dark` | `Surface_Light` / `Text_Light` | surface / text |
| `surfaceVariant` / `onSurfaceVariant` | `Surface2_Dark` / `Text2_Dark` | `Surface2_Light` / `Text2_Light` | surface-2 / text-2 |
| `surfaceContainerLowest` | `Bg_Dark` | `Surface_Light` | elevation 0 |
| `surfaceContainerLow` | `Surface_Dark` | `Surface_Light` | elevation 1 |
| `surfaceContainer` | `Surface2_Dark` | `Surface2_Light` | elevation 2 |
| `surfaceContainerHigh` / `Highest` | `Surface3_Dark` | `Surface3_Light` | elevation 3–4 |
| `surfaceTint` | `Color.Transparent` | `Color.Transparent` | Turns off automatic M3 tint so surface tones match the tokens exactly |
| `outline` / `outlineVariant` | `BorderStrong_Dark` / `Border_Dark` | `BorderStrong_Light` / `Border_Light` | border-strong / border |
| `error` / `onError` / `errorContainer` / `onErrorContainer` | `Error_Dark` / `OnError_Dark` / `ErrorContainer_Dark` / `Error_Dark` | `…_Light` (onErrorContainer = `Error_Light`) | error |
| `inverseSurface` / `inverseOnSurface` / `inversePrimary` | `Text_Dark` / `Bg_Dark` / `Primary_Light` | `Text_Light` / `Bg_Light` / `Primary_Dark` | snackbars |
| `scrim` | `Color(0xB3000000)` | `Color(0x661C1F24)` | scrim |

Do not enable dynamic color (`dynamicDarkColorScheme`). Subject and grading colors must stay stable for students to learn them.

### Extended colors: `StudyColors`

```kotlin
@Immutable
data class StudyColors(
    val text3: Color, val textDisabled: Color,
    val success: Color, val successContainer: Color,
    val warning: Color, val warningContainer: Color,
    val info: Color,
    val physics: Color, val chemistry: Color, val maths: Color,
    val mathInk: Color, val mathHighlight: Color, val mathAnnotation: Color, val mathBlockBg: Color,
    val gradeCorrect: Color, val gradePartial: Color, val gradeWrong: Color, val gradeNote: Color, val gradePaper: Color,
    val srsAgain: Color, val srsHard: Color, val srsGood: Color, val srsEasy: Color,
    val palAnswered: Color, val palNotAnswered: Color, val palMarked: Color, val palNotVisited: Color,
    val voiceListening: Color, val voiceSpeaking: Color, val voiceThinking: Color,
    val scanDim: Float, // 0.88f dark, 1f light; applied as ColorMatrix brightness on scans
)

val DarkStudyColors = StudyColors(
    text3 = Text3_Dark, textDisabled = TextDisabled_Dark,
    success = Success_Dark, successContainer = SuccessContainer_Dark,
    warning = Warning_Dark, warningContainer = WarningContainer_Dark, info = Primary_Dark,
    physics = Physics_Dark, chemistry = Chemistry_Dark, maths = Maths_Dark,
    mathInk = Text_Dark, mathHighlight = Primary_Dark.copy(alpha = 0.15f),
    mathAnnotation = Warning_Dark, mathBlockBg = Surface_Dark,
    gradeCorrect = Success_Dark, gradePartial = Warning_Dark, gradeWrong = Error_Dark,
    gradeNote = Primary_Dark, gradePaper = Color(0xFFEDEAE3),
    srsAgain = Error_Dark, srsHard = Warning_Dark, srsGood = Primary_Dark, srsEasy = Success_Dark,
    palAnswered = Success_Dark, palNotAnswered = Error_Dark, palMarked = Maths_Dark, palNotVisited = Text3_Dark,
    voiceListening = Secondary_Dark, voiceSpeaking = Primary_Dark, voiceThinking = Text2_Dark,
    scanDim = 0.88f,
)

val LightStudyColors = StudyColors(
    text3 = Text3_Light, textDisabled = TextDisabled_Light,
    success = Success_Light, successContainer = SuccessContainer_Light,
    warning = Warning_Light, warningContainer = WarningContainer_Light, info = Primary_Light,
    physics = Physics_Light, chemistry = Chemistry_Light, maths = Maths_Light,
    mathInk = Text_Light, mathHighlight = Primary_Light.copy(alpha = 0.12f),
    mathAnnotation = Warning_Light, mathBlockBg = Surface2_Light,
    gradeCorrect = Success_Light, gradePartial = Warning_Light, gradeWrong = Error_Light,
    gradeNote = Primary_Light, gradePaper = Color.White,
    srsAgain = Error_Light, srsHard = Warning_Light, srsGood = Primary_Light, srsEasy = Success_Light,
    palAnswered = Success_Light, palNotAnswered = Error_Light, palMarked = MarkedViolet_Light, palNotVisited = TextDisabled_Light,
    voiceListening = Secondary_Light, voiceSpeaking = Primary_Light, voiceThinking = Text3_Light,
    scanDim = 1f,
)

val LocalStudyColors = staticCompositionLocalOf { DarkStudyColors }
```

### `Typography` mapping

Use the Inter variable font with `FontVariation` weights, and JetBrains Mono for numerics. Sizes are in `sp`.

| M3 slot | Token | Size / line height | Weight | Letter spacing |
|---|---|---|---|---|
| `displayLarge` | `display` | 40 / 48 | SemiBold | -0.5.sp |
| `displayMedium` | `headline-lg` | 32 / 40 | SemiBold | -0.25.sp |
| `displaySmall` | `headline` | 26 / 34 | SemiBold | 0 |
| `headlineLarge` | `headline-lg` | 32 / 40 | SemiBold | -0.25.sp |
| `headlineMedium` | `headline` | 26 / 34 | SemiBold | 0 |
| `headlineSmall` | `title-lg` | 21 / 28 | SemiBold | 0 |
| `titleLarge` | `title` | 18 / 26 | SemiBold | 0 |
| `titleMedium` | `title-sm` | 16 / 24 | SemiBold | 0.1.sp |
| `titleSmall` | `label` (semibold) | 14 / 20 | SemiBold | 0.1.sp |
| `bodyLarge` | `reading` | 17 / 29 | Normal | 0 |
| `bodyMedium` | `body` | 16 / 26 | Normal | 0 |
| `bodySmall` | `body-sm` | 14 / 22 | Normal | 0.1.sp |
| `labelLarge` | `label` | 14 / 20 | Medium | 0.1.sp |
| `labelMedium` | `label-sm` | 12 / 16 | Medium | 0.3.sp |
| `labelSmall` | `caption` | 12 / 18 | Normal | 0.2.sp |

Set `fontFeatureSettings = "cv11, ss01"` on Inter styles. Extended styles go in `StudyTypography` next to `StudyColors`: `numericLarge` (Mono 24/32 Medium, `"tnum, lnum"`) and `numeric` (Mono 14/20 Medium, `"tnum, lnum"`). Also set `lineHeightStyle = LineHeightStyle(Alignment.Center, Trim.None)`, and `platformStyle = PlatformTextStyle(includeFontPadding = false)` on every style so spacing matches the web.

### `Shapes`

```kotlin
val StudyShapes = Shapes(
    extraSmall = RoundedCornerShape(4.dp),   // radius.xs
    small      = RoundedCornerShape(6.dp),   // radius.sm
    medium     = RoundedCornerShape(10.dp),  // radius.md
    large      = RoundedCornerShape(14.dp),  // radius.lg (sheets use top corners only)
    extraLarge = RoundedCornerShape(20.dp),  // radius.xl
)
// radius.full -> CircleShape
```

### Spacing, layout, elevation, motion

```kotlin
object Space { val x0_5 = 2.dp; val x1 = 4.dp; val x2 = 8.dp; val x3 = 12.dp; val x4 = 16.dp; val x5 = 20.dp
               val x6 = 24.dp; val x8 = 32.dp; val x10 = 40.dp; val x12 = 48.dp; val x16 = 64.dp; val x20 = 80.dp }
object Layout { val readingMaxWidth = 720.dp; val touchMin = 48.dp; val examTouch = 56.dp
                val railWidth = 80.dp; val sidebarWidth = 280.dp }
// Gutter by WindowSizeClass: Compact 16.dp, Medium 24.dp, Expanded 32.dp

// Elevation: use tonal surfaces, not shadowElevation, in dark theme.
//   level 1 -> Surface(color = surfaceContainerLow, border = BorderStroke(1.dp, outlineVariant))
//   level 2 -> surfaceContainer + outlineVariant border; light theme shadowElevation = 3.dp
//   level 3 -> surfaceContainerHigh + outline border;   light theme shadowElevation = 6.dp
//   level 4 -> surfaceContainerHighest + outline border; light theme shadowElevation = 8.dp
// Keep tonalElevation = 0.dp everywhere (surfaceTint is transparent anyway).

object Motion {
    const val Fast = 120; const val Base = 200; const val Slow = 320
    const val Deliberate = 480; const val Flip = 360; const val VoicePulse = 1600
    val Standard   = CubicBezierEasing(0.2f, 0f, 0f, 1f)
    val Decelerate = CubicBezierEasing(0.05f, 0.7f, 0.1f, 1f)
    val Accelerate = CubicBezierEasing(0.3f, 0f, 0.8f, 0.15f)
}
// Reduced motion: read Settings.Global.ANIMATOR_DURATION_SCALE (and the in-app toggle, J8-04).
// When 0 or the toggle is on, swap to tween(120) fades via a LocalReducedMotion flag.
```

### `StudyTheme`

```kotlin
@Composable
fun StudyTheme(darkTheme: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    val scheme = if (darkTheme) DarkColorScheme else LightColorScheme   // built from the table above
    val study = if (darkTheme) DarkStudyColors else LightStudyColors
    CompositionLocalProvider(
        LocalStudyColors provides study,
        LocalStudyTypography provides StudyTypographyDefault,
    ) {
        MaterialTheme(colorScheme = scheme, typography = StudyTypographyM3, shapes = StudyShapes, content = content)
    }
}

object StudyTheme {
    val colors: StudyColors @Composable @ReadOnlyComposable get() = LocalStudyColors.current
    val type: StudyTypography @Composable @ReadOnlyComposable get() = LocalStudyTypography.current
}
```

The in-app theme setting (System, Dark, Light) overrides `darkTheme`. Default to Dark on first launch when the system setting is unavailable.

### Math on Android

- **Long-form content** (lessons, tutor thread, solutions): use one pooled WebView per screen, loading bundled KaTeX assets offline from `file:///android_asset/katex/`. Inject the CSS from the web section, setting the variables from `StudyColors` and `MaterialTheme.typography.bodyLarge` (`--math-ink`, `--math-highlight`, base font size in px = sp × fontScale). Re-inject on theme or font-scale change. Disable JavaScript bridges other than the height-reporting callback.
- **Lists and cards** (PYQ results, flashcards, palette previews): render KaTeX to SVG on the server, or cache SVG per TeX string, and draw it with Coil's SVG decoder. Tint it with `mathInk` by rendering with `currentColor`. Size to `bodyLarge.fontSize × 1.1`.
- **Accessibility**: set `contentDescription` to the spoken form returned by the math service, not the raw TeX.

## QA checklist for implementers

- [ ] Theme switch updates every surface with no stray hard-coded hex. Search for `#` and `Color(0x` outside the theme files.
- [ ] KaTeX inline math inside `reading` text does not touch adjacent lines (check `\frac`, `\sum_{i=1}^{n}` and `\sqrt{\frac{a}{b}}`).
- [ ] Wide display math scrolls horizontally on a 360dp-wide phone and never shrinks.
- [ ] Exam timer uses tabular numerals: digits don't shift width as the time changes.
- [ ] Palette, grading and SRS states can be told apart in grayscale.
- [ ] Reduced motion: flashcard crossfade, static voice orb, no streaming typewriter.
- [ ] Android font scale 2.0 and web 200% zoom: no clipped buttons on J5-04 or J7-02.
