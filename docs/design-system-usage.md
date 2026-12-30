# Using the design tokens

This guide says which token to use for a given job on the web, and how to write it in code. The reasons behind each token, the measured contrast and the Android mapping are in [design-system/design-system.md](../design-system/design-system.md). The token values are in [design-system/tokens.json](../design-system/tokens.json), the Stitch export, which is the only source of colours, type, spacing, radii and motion.

`tests/design-system-usage.test.mjs` compiles every class in the examples below with the repository's Tailwind config, checks every `var(--…)` against `styles/tokens.css`, and checks that the tables name every colour, type and radius token.

## Where tokens reach the code

`npm run generate` (also run before every build) reads `tokens.json` and writes `styles/tokens.css`. Do not edit that file by hand. The tokens reach code in three ways, listed in order of preference.

1. **Shared classes and element styles** in `app/globals.css`: `.panel`, `.chip`, `.kicker`, `.skeleton`, `button.link` and the base styles for `body`, `a`, `button` and `[role="alert"]`. Use these before writing your own.
2. **Tailwind classes** in TSX. `tailwind.config.mjs` maps the colour, spacing, radius and type tokens to classes such as `bg-surface`, `p-4`, `rounded-md` and `text-body-sm`.
3. **CSS variables** in `app/globals.css` when a rule cannot be a class, for example a `::backdrop` or a `:after` element: `var(--color-*)`, `var(--voice-*)`, `var(--radius-md)`, `var(--radius-xl)`, `var(--reading-size)`, `var(--reading-line)`, `var(--duration-*)` and `var(--ease-*)`.

## Colour

Every colour class takes the token name after the property prefix: `bg-`, `text-`, `border-`, `ring-`, `outline-`, `fill-` or `stroke-`. The values switch with the theme, so never pick a colour by its look in one theme.

### Surfaces and lines

| Job                                                                 | Token           | Class                       |
| ------------------------------------------------------------------- | --------------- | --------------------------- |
| Page background, sticky and fixed bars, tab rows                    | `bg`            | `bg-bg`                     |
| Cards, list rows, message cards (elevation 1)                       | `surface`       | `bg-surface`                |
| Composer, menus, chips, hover fill on a `surface` row (elevation 2) | `surface-2`     | `bg-surface-2`              |
| Dialogs, hover fill on a `surface-2` control, progress tracks       | `surface-3`     | `bg-surface-3`              |
| Decorative 1 px dividers and card outlines                          | `border`        | `border-border`             |
| Outline of an input or control whose edge is its only boundary      | `border-strong` | `border-border-strong`      |
| Keyboard focus ring                                                 | `focus-ring`    | `outline-focus-ring`        |
| Dialog backdrop                                                     | `scrim`         | `var(--color-scrim)` in CSS |
| Text selection                                                      | `selection`     | set once on `::selection`   |

`border` measures 1.2 to 1.5:1 against the surfaces, so a text field or button outlined only in `border` cannot be found. Use `border-strong` for those.

### Text

| Job                                                   | Token           | Class                |
| ----------------------------------------------------- | --------------- | -------------------- |
| Body copy, headings, math ink                         | `text`          | `text-text`          |
| Metadata, descriptions, secondary labels              | `text-2`        | `text-text-2`        |
| Placeholders, hints, step numbers, line illustrations | `text-3`        | `text-text-3`        |
| Inactive controls only; never carries information     | `text-disabled` | `text-text-disabled` |

### Actions and emphasis

| Job                                                   | Token                  | Class                            |
| ----------------------------------------------------- | ---------------------- | -------------------------------- |
| Main action fill, links, selected tab, checked option | `primary`              | `bg-primary`, `text-primary`     |
| Label on a `primary` fill                             | `on-primary`           | `text-on-primary`                |
| Tonal button, student message bubble                  | `primary-container`    | `bg-primary-container`           |
| Label on `primary-container`                          | `on-primary-container` | `text-on-primary-container`      |
| Secondary emphasis, progress fill, voice listening    | `secondary`            | `bg-secondary`, `text-secondary` |
| Label on a `secondary` fill                           | `on-secondary`         | `text-on-secondary`              |
| Tint behind secondary content                         | `secondary-container`  | `bg-secondary-container`         |
| Informational notice text                             | `info`                 | `text-info`                      |

### Status

Pair each status colour with a glyph or a word (✓ Correct, ~ Partial, ✗ Wrong), since hue alone must not carry meaning. A tinted row uses the `*-container` background with the matching status text.

| Job                                         | Text or fill | Tint                | Label on a solid fill |
| ------------------------------------------- | ------------ | ------------------- | --------------------- |
| Correct, mastered, answered                 | `success`    | `success-container` | none                  |
| Partial credit, hard, due soon, slow stream | `warning`    | `warning-container` | none                  |
| Wrong, deductions, failures, delete         | `error`      | `error-container`   | `on-error`            |

### Voice

The voice states have their own variables and no Tailwind class: `var(--voice-listening)` while recording, `var(--voice-speaking)` while a reply plays and `var(--voice-thinking)` while an answer is pending. Use them in `app/globals.css`, as `.composer [data-listening="true"]` and `.answer[aria-busy="true"]:after` do.

### Domain colours that have a web stand-in

`tokens.json` also defines grading, SRS, question palette and math colours. The build does not emit them, but most resolve to the same value as a semantic token in both themes. Use the semantic class:

| Domain token                                                           | Use             |
| ---------------------------------------------------------------------- | --------------- |
| `grade.correct`, `srs.easy`, `palette-state.answered`                  | `success`       |
| `grade.partial`, `srs.hard`, `math.annotation`                         | `warning`       |
| `grade.wrong`, `srs.again`, `palette-state.not-answered`, `math.error` | `error`         |
| `grade.ai-note`, `srs.good`                                            | `primary`       |
| `palette-state.not-visited`                                            | `border-strong` |
| `math.ink`                                                             | `text`          |

### Domain colours with no web equivalent

`subject.physics`, `subject.chemistry`, `subject.maths`, `math.highlight`, `math.block-bg`, `grade.paper` and `palette-state.marked` match no semantic token in both themes, and `styles/tokens.css` does not define them. Do not approximate them with `primary` or a Tailwind palette colour. A screen that needs one must first add it to `scripts/generate.mjs` and `tailwind.config.mjs` as its own task. Until then, name the subject in text, as the dashboard rings and Review decks do.

### Example: a failed turn

From `components/TutorStates.tsx`. The tint and text come from the same status, and the glyph repeats the meaning.

```tsx
<span className="mt-2 flex items-start gap-2 rounded-sm bg-error-container p-3 text-body-sm text-error">
  <span
    aria-hidden="true"
    className="grid size-6 shrink-0 place-items-center rounded-full bg-error text-label-sm text-on-error"
  >
    !
  </span>
  <span>{message}</span>
</span>
```

### Example: a search field

From `components/Library.tsx`. The control outline is `border-strong`, the placeholder is `text-3` and the focus ring is `focus-ring`.

```tsx
<div className="flex items-center gap-2 rounded-md border border-border-strong bg-surface px-3 outline-2 outline-offset-2 outline-focus-ring focus-within:border-primary has-[:focus-visible]:outline">
  <input
    type="search"
    className="min-h-11 w-full border-0 bg-surface p-0 text-body-sm text-text placeholder:text-text-3 focus-visible:outline-none"
  />
</div>
```

### Example: a progress bar

From `components/History.tsx`. The track is `surface-3` and the fill is `secondary`.

```tsx
<div role="progressbar" className="h-2 rounded-full bg-surface-3">
  <div className="h-full rounded-full bg-secondary" style={{ width }} />
</div>
```

### Example: a rule that needs a variable

```css
.account dialog::backdrop {
  background: var(--color-scrim);
}
.composer [data-listening="true"] {
  color: var(--voice-listening);
  border-color: currentColor;
}
```

## Typography

Each type token is a `text-*` class that sets size, line height, weight and letter spacing together. Do not add `font-semibold` or a `leading-*` class on top. The base `h1` and `h2` styles in `app/globals.css` use Tailwind's own sizes, so give a heading its token class and `m-0` when it follows a Stitch screen.

| Job                                               | Token         | Class              |
| ------------------------------------------------- | ------------- | ------------------ |
| Score reveal, onboarding hero                     | `display`     | `text-display`     |
| Web page title                                    | `headline-lg` | `text-headline-lg` |
| Mobile screen title, section head                 | `headline`    | `text-headline`    |
| Card or dialog title                              | `title-lg`    | `text-title-lg`    |
| List header, lesson section title, app bar title  | `title`       | `text-title`       |
| Row title, empty-state title                      | `title-sm`    | `text-title-sm`    |
| Lessons, tutor answers, solutions, question stems | `reading`     | `text-reading`     |
| General UI copy                                   | `body`        | `text-body`        |
| Metadata, hints under fields, inline errors       | `body-sm`     | `text-body-sm`     |
| Buttons, tabs, option letters                     | `label`       | `text-label`       |
| Chips, badges, overlines, step numbers            | `label-sm`    | `text-label-sm`    |
| Timestamps, footnotes, token names in the gallery | `caption`     | `text-caption`     |
| Timer, score total                                | `numeric-lg`  | `text-numeric-lg`  |
| Marks, intervals, counts                          | `numeric`     | `text-numeric`     |

Add `font-mono tabular-nums` to the two numeric styles so digits keep their width while a timer runs. Keep long-form text within 720 px (`layout.reading-max-width`), for example with `max-w-[720px]` as `/learn` does; any container holding inline math needs a line height of at least 1.6, which `text-reading` gives.

```tsx
<header className="flex items-center justify-between">
  <h1 className="m-0 text-title text-text">Today</h1>
  <span className="chip">JEE Main</span>
</header>
<p className="m-0 text-body-sm text-text-2">{description}</p>
<span className="text-numeric-lg font-mono tabular-nums">{remaining}</span>
```

## Spacing

The spacing classes use the 4 px grid. Token keys are `0`, `0.5`, `1`, `2`, `3`, `4`, `5`, `6`, `8`, `10`, `12`, `16` and `20`, where the key times 4 is the size in px (`p-4` is 16 px, `0.5` is 2 px for optical nudges). Any other key, such as `p-7` or `min-h-11`, falls back to Tailwind's default rem scale and is not a token.

| Context                        | Class                  |
| ------------------------------ | ---------------------- |
| Card padding                   | `p-4`                  |
| Between cards in a list        | `space-y-3` or `gap-3` |
| Between sections               | `space-y-8`            |
| Icon to label                  | `gap-2`                |
| Phone gutter                   | `px-4`                 |
| Minimum touch target (48 px)   | `min-h-12`, `size-12`  |
| Room above the fixed study bar | `pb-20`                |

Some existing controls use `min-h-11` (44 px) and `size-11`. Use `min-h-12` for new ones.

## Radius

| Job                                                 | Token  | Class          |
| --------------------------------------------------- | ------ | -------------- |
| Square corners, such as tab buttons                 | `none` | `rounded-none` |
| Math highlight, annotation pins, small check boxes  | `xs`   | `rounded-xs`   |
| Inputs, small buttons, option letters, inline tints | `sm`   | `rounded-sm`   |
| Cards, buttons, message cards                       | `md`   | `rounded-md`   |
| Bottom sheets, dialogs, flashcards                  | `lg`   | `rounded-lg`   |
| Composer, hero cards                                | `xl`   | `rounded-xl`   |
| Chips, avatars, icon buttons, progress bars         | `full` | `rounded-full` |

## Elevation and layering

The web has no shadow tokens. Dark theme, the default, shows elevation as a lighter surface plus a border: elevation 1 is `bg-surface border border-border` (what `.panel` gives), elevation 2 is `bg-surface-2`, and elevation 3 is `bg-surface-3 border-border-strong`. Keep content at elevation 1 and do not stack more than two levels on a screen.

The `z` tokens are not exported either. Sticky and fixed bars use `z-10`, which matches `z.sticky`. Dialogs use the native `<dialog>` top layer, so they need no z-index.

```tsx
<nav className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-bg" />
<section className="panel space-y-2">…</section>
<div className="skeleton h-24" />
```

## Motion

Use only the motion variables: `--duration-fast` (120 ms) for hover, press and toggle, `--duration-base` (200 ms) for fades and tab indicators, `--duration-slow` (320 ms) for sheets, with `--ease-standard` by default, `--ease-decelerate` for entering and `--ease-accelerate` for leaving. Links, buttons, fields, `.panel` and `.chip` already transition over `fast`. Add the `.enter` class for an element that should fade in.

```css
.account dialog[open] {
  animation: sheet-in var(--duration-slow) var(--ease-decelerate);
}
```

The reduced-motion rule in `app/globals.css` turns every animation and transition into a `--duration-reduced` fade, so new motion needs no media query of its own. Nothing moves on exam screens except the option-select feedback.

## Themes

`:root` holds the dark theme, and `[data-theme="light"]` on any element switches its subtree to light. The app runs in dark; only the `/design` gallery renders the light copy. Do not use Tailwind's `dark:` variant, because the token classes already change with the theme.

## What not to write

| Avoid                                            | Why                                                   | Write instead                            |
| ------------------------------------------------ | ----------------------------------------------------- | ---------------------------------------- |
| `#8ab4ff`, `rgb(…)`, `hsl(…)` in TSX or CSS      | Bypasses the theme and the contrast test              | the token class or `var(--color-*)`      |
| `bg-[#161a20]`, `text-[color:…]`                 | An ad-hoc colour                                      | the token class                          |
| `bg-blue-500`, `text-gray-400`                   | Tailwind's palette still compiles but is not a token  | `bg-primary`, `text-text-2`              |
| `bg-primary/10`, `text-error/50`                 | Opacity modifiers generate no CSS for these variables | the `*-container` token                  |
| `border-border` on an input                      | Below 3:1, so the field cannot be found               | `border-border-strong`                   |
| `text-text-3` for body copy                      | Meant for hints and placeholders                      | `text-text-2`                            |
| `text-disabled` for a note the student must read | Below 4.5:1 by design                                 | `text-text-2`                            |
| `shadow-lg` on a dark card                       | Shadows do not show on dark surfaces                  | a higher surface and a border            |
| `transition-all duration-300`                    | Not a motion token                                    | the default transition or `--duration-*` |

`npm run lint` enforces the first four rows. The ESLint rule `design-tokens/no-raw-colour` (`eslint/design-tokens.mjs`, tested in `tests/design-token-lint.test.mjs`) reports a hex value, a colour function such as `rgb()`, `hsl()` or `color-mix()`, a Tailwind palette class, an arbitrary colour class or property, an opacity modifier on a colour token, and a named colour such as `red` in a style property or a `fill`, `stroke` or `color` attribute, in any string under `app/`, `components/` and `lib/` (except the generated `lib/api/`). Several page tests (`tests/library.test.ts`, `tests/gallery.test.ts` and others) also fail when a hex, `rgb()` or `hsl()` value appears in their component, and `tests/contrast.test.ts` fails when a token pair falls below its WCAG ratio. Open `/design` in a dev server to see every token and shared component in both themes.
