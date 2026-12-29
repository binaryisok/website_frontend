import Link from "next/link";
import { TutorEmpty } from "./TutorStates";
import { radiusClass, typeClass } from "./GalleryClasses";
import {
  colorVar,
  colors,
  radii,
  themes,
  typeLabel,
  typeScale,
  voices,
  type Theme,
} from "../lib/gallery";

// Component gallery for the design system. Every colour is a token: swatches
// read the --color-* and --voice-* variables from styles/tokens.css, and the
// components use the same classes as the pages that ship them.

const themeName: Record<Theme, string> = { dark: "Dark", light: "Light" };

const subjects = [
  ["Physics", "text-primary"],
  ["Chemistry", "text-secondary"],
  ["Mathematics", "text-warning"],
] as const;

// Each status pairs its colour with a glyph, so hue is never the only signal.
const statuses = [
  ["✓", "Correct", "bg-success-container text-success"],
  ["~", "Partial credit", "bg-warning-container text-warning"],
  ["✗", "Wrong", "bg-error-container text-error"],
] as const;

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="space-y-4">
      <h2 id={id} className="m-0 text-title text-text">
        {title}
      </h2>
      {children}
    </section>
  );
}

// Shows its children once per theme. The light copy sets data-theme, which
// redefines the colour variables for everything inside it.
function Themed({
  label,
  children,
}: {
  label: string;
  children: (theme: Theme) => React.ReactNode;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {themes.map((theme) => (
        <div
          key={theme}
          role="group"
          aria-label={label + ", " + themeName[theme] + " theme"}
          data-theme={theme}
          className="space-y-4 rounded-md border border-border bg-bg p-4 text-text"
        >
          <p className="kicker">{themeName[theme]}</p>
          {children(theme)}
        </div>
      ))}
    </div>
  );
}

function Swatch({ name, value }: { name: string; value: string }) {
  return (
    <li className="flex items-center gap-2">
      <span
        aria-hidden
        className="size-8 shrink-0 rounded-sm border border-border"
        style={{ background: value }}
      />
      <code className="text-caption text-text-2">{name}</code>
    </li>
  );
}

export function Gallery() {
  return (
    <main className="mx-auto my-0 space-y-8 pb-12">
      <header className="space-y-2">
        <Link href="/">← Study desk</Link>
        <h1 className="m-0 text-headline-lg text-text">Design system</h1>
        <p className="text-body text-text-2">
          Tokens and components from the Stitch export, in the dark and light
          themes. The tokens live in <code>design-system/tokens.json</code>.
        </p>
      </header>

      <Section id="colour" title="Colour">
        <Themed label="Colour">
          {() => (
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {colors.map((name) => (
                <Swatch key={name} name={name} value={colorVar(name)} />
              ))}
              {voices.map((name) => (
                <Swatch
                  key={"voice-" + name}
                  name={"voice-" + name}
                  value={colorVar(name, "voice")}
                />
              ))}
            </ul>
          )}
        </Themed>
      </Section>

      <Section id="type" title="Type">
        <ul className="panel space-y-3">
          {typeScale.map((style) => (
            <li
              key={style.name}
              className="flex flex-wrap items-baseline justify-between gap-x-4"
            >
              <span className={typeClass[style.name] + " text-text"}>
                {style.mono ? "02:45:10" : "Maxima and minima"}
              </span>
              <code className="text-caption text-text-2">
                {style.name} · {typeLabel(style)}
              </code>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="radius" title="Radius">
        <ul className="flex flex-wrap gap-4">
          {radii.map(({ name, px }) => (
            <li key={name} className="space-y-1 text-center">
              <span
                aria-hidden
                className={
                  "block size-14 border border-border-strong bg-surface-2 " +
                  radiusClass[name]
                }
              />
              <code className="text-caption text-text-2">
                {name} {px}
              </code>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="buttons" title="Buttons">
        <Themed label="Buttons">
          {() => (
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit">Primary</button>
              <button type="button">Secondary</button>
              <button type="submit" disabled>
                Disabled
              </button>
              <button type="button" className="link">
                Text link
              </button>
            </div>
          )}
        </Themed>
      </Section>

      <Section id="chips" title="Chips and status">
        <Themed label="Chips and status">
          {() => (
            <>
              <div className="flex flex-wrap gap-2">
                {subjects.map(([name, tint]) => (
                  <span key={name} className={"chip " + tint}>
                    {name}
                  </span>
                ))}
              </div>
              <ul className="space-y-2">
                {statuses.map(([glyph, label, tone]) => (
                  <li
                    key={label}
                    className={
                      "flex items-center gap-2 rounded-sm px-3 py-2 text-label " +
                      tone
                    }
                  >
                    <span aria-hidden>{glyph}</span>
                    {label}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Themed>
      </Section>

      <Section id="cards" title="Cards">
        <Themed label="Cards">
          {() => (
            <>
              <article className="panel space-y-2">
                <p className="kicker">Physics</p>
                <h3 className="m-0 text-title-sm text-text">Motion & energy</h3>
                <p className="text-body-sm text-text-2">
                  2 questions · 1 solved
                </p>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                  <div className="h-full w-1/2 rounded-full bg-primary" />
                </div>
              </article>
              <TutorEmpty />
            </>
          )}
        </Themed>
      </Section>

      <Section id="fields" title="Fields and options">
        <Themed label="Fields and options">
          {(theme) => (
            <>
              <label className="block space-y-2">
                <span className="text-label text-text">Topic</span>
                <input
                  className="panel w-full"
                  defaultValue="Rotational dynamics"
                />
              </label>
              <label className="block space-y-2">
                <span className="text-label text-text">Questions</span>
                <input
                  className="panel w-full"
                  defaultValue="80"
                  aria-invalid
                  aria-describedby={theme + "-count-error"}
                />
                <p
                  id={theme + "-count-error"}
                  className="text-body-sm text-error"
                >
                  Enter a whole number from 1 to 50.
                </p>
              </label>
              <fieldset className="study space-y-2">
                <legend className="mb-2 text-label text-text">
                  Answer options
                </legend>
                {["10 m", "20 m"].map((option, index) => (
                  <label key={option} className="option panel relative">
                    <input
                      className="absolute inset-0 size-full cursor-pointer opacity-0"
                      type="radio"
                      aria-label={option}
                      name={theme + "-option"}
                      defaultChecked={index === 1}
                    />
                    <span aria-hidden>{"AB"[index]}</span>
                    {option}
                  </label>
                ))}
              </fieldset>
            </>
          )}
        </Themed>
      </Section>
    </main>
  );
}
