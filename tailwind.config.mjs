import { readFileSync } from "node:fs";
const tokens = JSON.parse(readFileSync("design-system/tokens.json", "utf8"));
function map(group, convert) {
  return Object.fromEntries(
    Object.entries(group)
      .filter(([, token]) => token.$value !== undefined)
      .map(([name, token]) => [name, convert(token.$value, name)]),
  );
}
const px = (value) => value + "px";
const config = {
  content: ["./{app,components}/**/*.tsx"],
  theme: {
    extend: {
      colors: map(tokens.color.dark, (_, name) => "var(--color-" + name + ")"),
      spacing: map(tokens.space, px),
      borderRadius: map(tokens.radius, px),
      fontSize: map(tokens.type, (t) => [
        px(t.fontSize),
        {
          lineHeight: px(t.lineHeight),
          fontWeight: String(t.fontWeight),
          letterSpacing: px(t.letterSpacing),
        },
      ]),
    },
  },
};
export default config;
