import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync("app/globals.css", "utf8");
const print = css.slice(css.indexOf("@media print {"));

test("printed pages are numbered in the page footer", () => {
  assert.match(
    print,
    /@page {\s*margin: 15mm;\s*@bottom-center {\s*content: "Page " counter\(page\) " of " counter\(pages\);/,
  );
});

test("worksheet, evaluation results and review home print on paper colours", () => {
  const paper = "main.worksheet, main.review, main.evaluation > .results";
  assert.ok(print.includes(`:root:has(${paper}) {\n    color-scheme: light;`));
  assert.match(
    print,
    new RegExp(
      `body:has\\(${paper.replace(/[.()>]/g, "\\$&")}\\) {[^}]*background: Canvas;\\s*color: CanvasText;`,
    ),
  );
  assert.doesNotMatch(print, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|var\(--/i);
});

test("evaluation results leave the form and every control off the page", () => {
  assert.match(
    print,
    /main\.evaluation:has\(> \.results\) > :not\(\.results\) {\s*display: none !important;/,
  );
  assert.match(
    print,
    /main\.evaluation \.results :is\(a, button\) {\s*display: none !important;/,
  );
  const page = readFileSync("app/evaluate/page.tsx", "utf8");
  assert.match(page, /<main className="evaluation /);
  assert.match(page, /className="results /);
});

test("the review home hides its controls and keeps cards whole", () => {
  for (const hidden of [
    "main.review nav",
    'main.review [role="progressbar"]',
    "main.review button:not(.deck)",
  ])
    assert.ok(print.includes(hidden), hidden);
  assert.match(print, /main\.review header {\s*position: static;/);
  assert.match(
    print,
    /main\.review \.panel,\s*main\.review li,\s*main\.evaluation \.results li {\s*break-inside: avoid;/,
  );
});
