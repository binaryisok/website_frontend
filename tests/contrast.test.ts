import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// WCAG 2.2 AA contrast audit of the Stitch token theme. Text pairs need
// 4.5:1 (1.4.3). Non-text indicators need 3:1 against adjacent colours
// (1.4.11): the focus ring, `border-strong` (the outline of inputs and
// controls) and the question palette states. Disabled text is exempt under
// 1.4.3, and `border` is a decorative divider that no control relies on.

type Token = { $value?: string } & Record<string, unknown>;
const tokens = JSON.parse(readFileSync("design-system/tokens.json", "utf8"));

function resolve(value: string): string {
  if (!value.startsWith("{")) return value;
  const token = value
    .slice(1, -1)
    .split(".")
    .reduce((node, key) => node[key], tokens) as Token;
  return resolve(token.$value!);
}

function channel(byte: number) {
  const c = byte / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string) {
  assert.match(hex, /^#[0-9a-f]{6}$/i, hex + " must be opaque");
  const [r, g, b] = [1, 3, 5].map((i) =>
    channel(parseInt(hex.slice(i, i + 2), 16)),
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Composites a #rrggbbaa overlay onto an opaque colour.
function over(overlay: string, base: string) {
  assert.match(overlay, /^#[0-9a-f]{8}$/i, overlay + " must be translucent");
  const alpha = parseInt(overlay.slice(7, 9), 16) / 255;
  return (
    "#" +
    [1, 3, 5]
      .map((i) => {
        const [top, bottom] = [overlay, base].map((hex) =>
          parseInt(hex.slice(i, i + 2), 16),
        );
        return Math.round(top * alpha + bottom * (1 - alpha))
          .toString(16)
          .padStart(2, "0");
      })
      .join("")
  );
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const surfaces = ["bg", "surface", "surface-2", "surface-3"];
const text = [
  "text",
  "text-2",
  "text-3",
  "primary",
  "secondary",
  "success",
  "warning",
  "error",
  "info",
];
const filled: [string, string][] = [
  ["on-primary", "primary"],
  ["on-secondary", "secondary"],
  ["on-error", "error"],
  ["on-primary-container", "primary-container"],
  ["primary", "primary-container"],
  ["secondary", "secondary-container"],
  ["success", "success-container"],
  ["warning", "warning-container"],
  ["error", "error-container"],
];
// Nested tokens used as text or icons on a surface.
const nested = [
  "subject.physics",
  "subject.chemistry",
  "subject.maths",
  "math.ink",
  "math.annotation",
  "math.error",
  "grade.correct",
  "grade.partial",
  "grade.wrong",
  "grade.ai-note",
  "srs.again",
  "srs.hard",
  "srs.good",
  "srs.easy",
  "voice.listening",
  "voice.speaking",
  "voice.thinking",
];
// Non-text indicators that need 3:1 on every surface.
const indicators = [
  "focus-ring",
  "border-strong",
  "palette-state.answered",
  "palette-state.not-answered",
  "palette-state.marked",
  "palette-state.not-visited",
];

for (const theme of ["dark", "light"]) {
  const colors = tokens.color[theme];
  const color = (path: string) =>
    resolve(path.split(".").reduce((node, key) => node[key], colors).$value);

  test(theme + " theme meets WCAG AA contrast for every text pair", () => {
    const failures: string[] = [];
    const check = (fg: string, bg: string, minimum: number) => {
      const ratio = contrast(color(fg), color(bg));
      if (ratio < minimum)
        failures.push(`${fg} on ${bg}: ${ratio.toFixed(2)}:1 < ${minimum}:1`);
    };
    for (const bg of surfaces) {
      for (const fg of [...text, ...nested]) check(fg, bg, 4.5);
    }
    for (const [fg, bg] of filled) check(fg, bg, 4.5);
    check("math.ink", "math.block-bg", 4.5);
    check("math.annotation", "math.block-bg", 4.5);
    assert.deepEqual(failures, []);
  });

  test(theme + " theme meets WCAG AA non-text contrast", () => {
    const failures: string[] = [];
    for (const bg of surfaces)
      for (const fg of indicators) {
        const ratio = contrast(color(fg), color(bg));
        if (ratio < 3)
          failures.push(`${fg} on ${bg}: ${ratio.toFixed(2)}:1 < 3:1`);
      }
    assert.deepEqual(failures, []);
  });

  test(theme + " math highlight keeps math text at 4.5:1", () => {
    // Highlighted terms sit in tutor answers, lessons and math blocks.
    const failures: string[] = [];
    for (const bg of ["bg", "surface", "surface-2", "math.block-bg"])
      for (const fg of ["math.ink", "math.annotation"]) {
        const ratio = contrast(
          color(fg),
          over(color("math.highlight"), color(bg)),
        );
        if (ratio < 4.5)
          failures.push(
            `${fg} on math.highlight over ${bg}: ${ratio.toFixed(2)}:1`,
          );
      }
    assert.deepEqual(failures, []);
  });
}

test("generated CSS ships the audited token values", () => {
  const css = readFileSync("styles/tokens.css", "utf8");
  const [dark, light] = css.split('[data-theme="light"]');
  for (const [theme, block] of [
    ["dark", dark],
    ["light", light],
  ] as const) {
    for (const name of [
      ...surfaces,
      ...text,
      ...filled.flat(),
      "focus-ring",
      "border-strong",
    ]) {
      const value = resolve(tokens.color[theme][name].$value).toLowerCase();
      assert.match(
        block,
        new RegExp(`--color-${name}: ${value};`),
        `${theme} ${name}. Run npm run generate.`,
      );
    }
  }
});

test("contrast follows the WCAG relative luminance formula", () => {
  assert.equal(contrast("#000000", "#ffffff"), 21);
  assert.equal(contrast("#777777", "#777777"), 1);
  assert.equal(contrast("#767676", "#ffffff").toFixed(2), "4.54");
  assert.equal(over("#ffffff80", "#000000"), "#808080");
  assert.equal(over("#2f5bd300", "#faf8f3"), "#faf8f3");
});
