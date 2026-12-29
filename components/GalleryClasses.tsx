// Tailwind only generates classes it finds written out in app/ and
// components/*.tsx, so the gallery's type and radius classes are listed here
// in full. tests/gallery.test.ts checks that they cover every token.

export const typeClass: Record<string, string> = {
  display: "text-display",
  "headline-lg": "text-headline-lg",
  headline: "text-headline",
  "title-lg": "text-title-lg",
  title: "text-title",
  "title-sm": "text-title-sm",
  reading: "text-reading",
  body: "text-body",
  "body-sm": "text-body-sm",
  label: "text-label",
  "label-sm": "text-label-sm",
  caption: "text-caption",
  "numeric-lg": "text-numeric-lg font-mono tabular-nums",
  numeric: "text-numeric font-mono tabular-nums",
};

export const radiusClass: Record<string, string> = {
  none: "rounded-none",
  xs: "rounded-xs",
  sm: "rounded-sm",
  md: "rounded-md",
  lg: "rounded-lg",
  xl: "rounded-xl",
  full: "rounded-full",
};
