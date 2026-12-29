import tokens from "../design-system/tokens.json";

// Data for the /design component gallery, read from the Stitch token export
// so the gallery lists every token the build turns into CSS and Tailwind.

type Group = Record<string, unknown>;
type TypeValue = {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  fontWeight: number;
};

// Token names in a group, skipping $type and $description and nested groups.
function named(group: Group) {
  return Object.entries(group)
    .filter(
      ([name, token]) =>
        !name.startsWith("$") &&
        typeof token === "object" &&
        token !== null &&
        "$value" in token,
    )
    .map(([name]) => name);
}

export const themes = ["dark", "light"] as const;
export type Theme = (typeof themes)[number];

/** Semantic colours that styles/tokens.css defines as --color-* variables. */
export const colors = named(tokens.color.dark);

/** Voice colours, defined as --voice-* variables. */
export const voices = named(tokens.color.dark.voice);

/** CSS variable that holds a colour token in the active theme. */
export function colorVar(name: string, group: "color" | "voice" = "color") {
  return "var(--" + group + "-" + name + ")";
}

export type TypeStyle = {
  name: string;
  size: number;
  line: number;
  weight: number;
  mono: boolean;
};

/** The type scale in token order, with sizes in px. */
export const typeScale: TypeStyle[] = named(tokens.type).map((name) => {
  const value = (
    tokens.type as unknown as Record<string, { $value: TypeValue }>
  )[name].$value;
  return {
    name,
    size: value.fontSize,
    line: value.lineHeight,
    weight: value.fontWeight,
    mono: value.fontFamily === "{font.family.mono}",
  };
});

/** "16 / 26 · 400", the size, line height and weight beside a specimen. */
export function typeLabel(style: TypeStyle) {
  return (
    style.size +
    " / " +
    style.line +
    " · " +
    style.weight +
    (style.mono ? " · mono" : "")
  );
}

/** Radius tokens in token order with their px value. */
export const radii = named(tokens.radius).map((name) => ({
  name,
  px: (tokens.radius as unknown as Record<string, { $value: number }>)[name]
    .$value,
}));
