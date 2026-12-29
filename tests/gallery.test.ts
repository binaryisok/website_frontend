import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import tokens from "../design-system/tokens.json";
import {
  colorVar,
  colors,
  radii,
  typeLabel,
  typeScale,
  voices,
} from "../lib/gallery";
import { radiusClass, typeClass } from "../components/GalleryClasses";

const css = readFileSync("styles/tokens.css", "utf8");
function variables(block: string, prefix: string) {
  return [...block.matchAll(new RegExp("--" + prefix + "-([\\w-]+):", "g"))]
    .map((match) => match[1])
    .sort();
}
const [dark, light] = css.split('[data-theme="light"]');

test("the gallery shows every colour variable of both themes", () => {
  assert.ok(colors.length >= 28);
  assert.deepEqual([...colors].sort(), variables(dark, "color"));
  assert.deepEqual([...colors].sort(), variables(light, "color"));
  assert.deepEqual([...voices].sort(), variables(dark, "voice"));
  assert.deepEqual([...voices].sort(), variables(light, "voice"));
  assert.equal(colorVar("surface-2"), "var(--color-surface-2)");
  assert.equal(colorVar("listening", "voice"), "var(--voice-listening)");
});

test("every type and radius token has a written-out Tailwind class", () => {
  const typeNames = Object.keys(tokens.type).filter((k) => !k.startsWith("$"));
  assert.deepEqual(
    typeScale.map((style) => style.name),
    typeNames,
  );
  assert.deepEqual(Object.keys(typeClass).sort(), [...typeNames].sort());
  for (const [name, className] of Object.entries(typeClass))
    assert.match(className, new RegExp("^text-" + name + "\\b"));
  assert.deepEqual(
    Object.keys(radiusClass).sort(),
    radii.map((r) => r.name).sort(),
  );
  for (const [name, className] of Object.entries(radiusClass))
    assert.equal(className, "rounded-" + name);
});

test("type labels give size, line height, weight and the mono family", () => {
  const body = typeScale.find((style) => style.name === "body")!;
  assert.equal(typeLabel(body), "16 / 26 · 400");
  const timer = typeScale.find((style) => style.name === "numeric-lg")!;
  assert.equal(typeLabel(timer), "24 / 32 · 500 · mono");
  assert.deepEqual(
    typeScale.filter((style) => style.mono).map((style) => style.name),
    ["numeric-lg", "numeric"],
  );
  assert.deepEqual(
    radii.map((r) => [r.name, r.px]),
    [
      ["none", 0],
      ["xs", 4],
      ["sm", 6],
      ["md", 10],
      ["lg", 14],
      ["xl", 20],
      ["full", 9999],
    ],
  );
});

test("gallery uses design tokens only, with no ad-hoc colours", () => {
  for (const file of [
    "components/Gallery.tsx",
    "components/GalleryClasses.tsx",
    "app/design/page.tsx",
    "lib/gallery.ts",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, file);
    assert.doesNotMatch(source, /(?:bg|text|border)-\[/, file);
  }
});
