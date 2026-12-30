import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import tokens from "../design-system/tokens.json";
import { REDUCED_MOTION_QUERY, revealedSentences } from "../lib/motion";

const css = readFileSync("app/globals.css", "utf8");
const generated = readFileSync("styles/tokens.css", "utf8");
const reduced = css.slice(css.indexOf("@media " + REDUCED_MOTION_QUERY));
const reducedBlock = reduced.slice(0, reduced.indexOf("\n  }\n}") + 4);
function keyframes(name: string) {
  const start = css.indexOf("@keyframes " + name + " {");
  assert.ok(start >= 0, name);
  return css.slice(start, css.indexOf("\n}", start));
}
function block(selector: string) {
  const start = css.indexOf("\n" + selector + " {");
  assert.ok(start >= 0, selector);
  return css.slice(start, css.indexOf("}", start));
}

test("every motion token is a generated CSS variable", () => {
  const { duration, easing, reduced } = tokens.motion;
  for (const [name, item] of Object.entries(duration))
    if (typeof item === "object")
      assert.match(
        generated,
        new RegExp(`--duration-${name}: ${item.$value};`),
      );
  for (const [name, item] of Object.entries(easing))
    if (typeof item === "object")
      assert.ok(
        generated.includes(
          `--ease-${name}: cubic-bezier(${item.$value.join(", ")});`,
        ),
        name,
      );
  assert.match(generated, /--duration-reduced: 120ms;/);
  assert.equal(reduced["fallback-duration"].$value, "120ms");
});

test("app styles take every duration and easing from the tokens", () => {
  const motion = css.replace(reducedBlock, "");
  assert.doesNotMatch(motion, /\d+m?s\b/);
  assert.doesNotMatch(motion, /cubic-bezier|ease-in|ease-out|\blinear\b/);
  assert.match(
    css,
    /\.chip {\s+transition-property:\s+color, background-color, border-color, text-decoration-color, box-shadow,\s+opacity;\s+transition-duration: var\(--duration-fast\);/,
  );
  assert.match(css, /transition-timing-function: var\(--ease-standard\);/);
  assert.match(block('  [role="tab"]'), /var\(--duration-base\)/);
  assert.match(
    block("  .enter"),
    /animation: enter var\(--duration-base\) var\(--ease-decelerate\);/,
  );
  assert.match(
    block("  .account dialog[open]"),
    /animation: sheet-in var\(--duration-slow\) var\(--ease-decelerate\);/,
  );
});

test("reduced motion turns movement into a 120ms opacity fade", () => {
  assert.match(
    reducedBlock,
    /animation-duration: var\(--duration-reduced\) !important;/,
  );
  assert.match(
    reducedBlock,
    /transition-duration: var\(--duration-reduced\) !important;/,
  );
  assert.match(reducedBlock, /animation-iteration-count: 1 !important;/);
  assert.match(reducedBlock, /scroll-behavior: auto !important;/);
  // Only non-moving properties may transition, as in design-system/handoff.md.
  assert.match(
    reducedBlock,
    /transition-property:\s+opacity, color, background-color, border-color !important;/,
  );
  assert.match(
    reducedBlock,
    /\.enter,\s+\.flashcard,\s+\.account dialog\[open\] {\s+animation-name: fade-in !important;/,
  );
  assert.match(keyframes("fade-in"), /opacity: 0;/);
  assert.doesNotMatch(keyframes("fade-in"), /translate|transform|scale/);
  // The full-motion keyframes are the ones that move.
  assert.match(keyframes("enter"), /translate: 0 4px;/);
  assert.match(keyframes("sheet-in"), /translate: 0 16px;/);
  assert.match(keyframes("flip"), /rotateY\(-90deg\)/);
});

test("printing stops every transition and animation", () => {
  const print = css.slice(css.indexOf("@media print {"));
  assert.match(
    print,
    /\*,\s+::before,\s+::after {\s+transition: none !important;\s+animation: none !important;/,
  );
});

test("exam screens get no entrance motion", () => {
  for (const name of ["Practice", "Paper", "Assessment"]) {
    const source = readFileSync(`components/${name}.tsx`, "utf8");
    assert.doesNotMatch(source, /\benter\b|animate-/, name);
  }
});

test("a streaming answer is revealed one finished sentence at a time", () => {
  assert.equal(revealedSentences(""), "");
  assert.equal(revealedSentences("Velocity is"), "");
  assert.equal(
    revealedSentences("Velocity is a vector. Speed is"),
    "Velocity is a vector.",
  );
  assert.equal(revealedSentences("Is it? Yes! Then"), "Is it? Yes!");
  assert.equal(
    revealedSentences("Use g = 9.8 m/s². Then"),
    "Use g = 9.8 m/s².",
  );
  assert.equal(revealedSentences("It is 3.5"), "");
  assert.equal(revealedSentences("A line\nnext"), "A line\n");
  assert.equal(revealedSentences('He said "stop." Then'), 'He said "stop."');
  assert.equal(revealedSentences("Ends here."), "");
  assert.equal(revealedSentences("Ends here. "), "Ends here.");
});
