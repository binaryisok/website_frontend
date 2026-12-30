import type { ReactNode } from "react";

// Empty-state illustrations for Library, Learn and Review. The design system
// allows illustrations only as single-colour line art in `text-3`
// (design-system.md, Iconography and imagery), so every drawing is strokes in
// currentColor on a 64-unit grid, coloured by the `text-text-3` token class.
// They are decorative: the title and message beside them carry the meaning.
export const illustrations = {
  // A bookmark ribbon over an open page.
  bookmarks: [
    "M14 10h28a4 4 0 0 1 4 4v40H18a4 4 0 0 1-4-4Z",
    "M22 22h16M22 30h16M22 38h10",
    "M42 6v20l6-5 6 5V6Z",
  ],
  // A note page with a folded corner and a pencil.
  notes: [
    "M14 8h26l10 10v38H14Z",
    "M40 8v10h10",
    "M22 28h20M22 36h20M22 44h12",
    "m38 50 14-14 4 4-14 14h-4Z",
  ],
  // A magnifier over an empty list.
  search: [
    "M10 14h24M10 24h16M10 34h12",
    "M40 22a12 12 0 1 1 0 24a12 12 0 1 1 0-24Z",
    "m49 43 9 9",
  ],
  // An open book with blank pages.
  lesson: [
    "M32 16c-6-4-14-5-22-4v38c8-1 16 0 22 4Z",
    "M32 16c6-4 14-5 22-4v38c-8-1-16 0-22 4Z",
    "M32 16v38",
  ],
  // A stack of cards with nothing answered yet.
  "review-empty": [
    "M16 20h32a4 4 0 0 1 4 4v24a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V24a4 4 0 0 1 4-4Z",
    "M18 14h28M22 8h20",
    "M26 36h12",
  ],
  // The same cards with a check: every answered question is correct.
  "review-done": [
    "M16 20h32a4 4 0 0 1 4 4v24a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V24a4 4 0 0 1 4-4Z",
    "M18 14h28M22 8h20",
    "m24 36 6 6 10-12",
  ],
} as const satisfies Record<string, readonly string[]>;

export type IllustrationName = keyof typeof illustrations;

export function Illustration({ name }: { name: IllustrationName }) {
  return (
    <svg
      aria-hidden="true"
      data-illustration={name}
      className="shrink-0 text-text-3"
      width="64"
      height="64"
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {illustrations[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

// A centred card with an illustration, a title and a message. `children`
// holds an optional next step, such as a link.
export function EmptyState({
  illustration,
  title,
  message,
  children,
}: {
  illustration: IllustrationName;
  title: string;
  message: ReactNode;
  children?: ReactNode;
}) {
  const id = "empty-" + illustration;
  return (
    <section
      data-state="empty"
      aria-labelledby={id}
      className="panel flex flex-col items-center gap-3 text-center"
    >
      <Illustration name={illustration} />
      <h2 id={id} className="m-0 text-title-sm text-text">
        {title}
      </h2>
      <p className="m-0 text-body-sm text-text-2">{message}</p>
      {children}
    </section>
  );
}
