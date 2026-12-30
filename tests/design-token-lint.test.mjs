import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ESLint, RuleTester } from "eslint";
import tsParser from "@typescript-eslint/parser";
import plugin, { rawColours } from "../eslint/design-tokens.mjs";

// The design token lint: `npm run lint` fails when a component writes a raw
// colour instead of a token from design-system/tokens.json.

const tokens = Object.keys(
  JSON.parse(readFileSync("design-system/tokens.json", "utf8")).color.dark,
).filter((name) => !name.startsWith("$"));
const rule = plugin.rules["no-raw-colour"];
const options = [{ tokens }];
const tester = new RuleTester({
  languageOptions: {
    parser: tsParser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});
const invalid = (code, value, reason) => ({
  code,
  options,
  errors: [{ messageId: "raw", data: { value, reason } }],
});

test("token classes, variables and non-colour values pass", () => {
  tester.run("no-raw-colour", rule, {
    valid: [
      `<p className="bg-surface text-text-2 border-border-strong" />`,
      `<a className="hover:bg-surface-2 focus-visible:outline-focus-ring" />`,
      `<b className="text-body-sm text-center border-2 bg-cover" />`,
      `<div className="max-w-[720px] grid-cols-[280px_720px] w-1/2" />`,
      `<div className="aria-[current=page]:text-primary has-[:checked]:bg-primary-container" />`,
      `<div style={{ color: "var(--color-text)", fill: "currentColor" }} />`,
      `<svg fill="none" stroke="currentColor" />`,
      `<a href="#main">Skip</a>`,
      `<a href="#question-12" />`,
      `const label = "Question #12, red flag on page 3";`,
      `const copy = "Mix the blue and red solutions";`,
      "const cls = `bg-${tone} text-on-primary`;",
    ].map((code) => ({ code, options })),
    invalid: [],
  });
});

test("raw colours fail with the value and the reason", () => {
  tester.run("no-raw-colour", rule, {
    valid: [],
    invalid: [
      invalid(`<p style={{ color: "#8ab4ff" }} />`, "#8ab4ff", "hex colour"),
      invalid(`const c = "#fff";`, "#fff", "hex colour"),
      invalid(`const c = "#000000b3";`, "#000000b3", "hex colour"),
      invalid(
        `<p style={{ background: "rgb(0 0 0 / 50%)" }} />`,
        "rgb(",
        "colour function",
      ),
      invalid(`const c = "rgba(1,2,3,.5)";`, "rgba(", "colour function"),
      invalid(`const c = "hsl(210 50% 40%)";`, "hsl(", "colour function"),
      invalid(`const c = "oklch(70% 0.1 250)";`, "oklch(", "colour function"),
      invalid(
        `const c = "color-mix(in srgb, var(--color-primary), white)";`,
        "color-mix(",
        "colour function",
      ),
      invalid(
        `<p className="p-4 bg-blue-500" />`,
        "bg-blue-500",
        "Tailwind palette class",
      ),
      invalid(
        `<p className="hover:text-gray-400" />`,
        "hover:text-gray-400",
        "Tailwind palette class",
      ),
      invalid(
        `<p className="border-t-red-600" />`,
        "border-t-red-600",
        "Tailwind palette class",
      ),
      invalid(
        `<p className="bg-white/10" />`,
        "bg-white/10",
        "Tailwind palette class",
      ),
      invalid(
        `<p className="text-black" />`,
        "text-black",
        "Tailwind palette class",
      ),
      invalid(`<p className="bg-[#161a20]" />`, "#161a20", "hex colour"),
      invalid(
        `<p className="text-[color:var(--color-text)]" />`,
        "text-[color:",
        "arbitrary colour class",
      ),
      invalid(
        `<p className="bg-[red]" />`,
        "bg-[red]",
        "arbitrary colour class",
      ),
      invalid(
        `<p className="[background-color:var(--color-bg)]" />`,
        "[background-color:",
        "arbitrary colour property",
      ),
      invalid(
        `<p className="bg-primary/10" />`,
        "bg-primary/10",
        "opacity modifier on a colour token",
      ),
      invalid(`<p style={{ color: "red" }} />`, "red", "named colour"),
      invalid(
        `<p style={{ border: "1px solid tomato" }} />`,
        "tomato",
        "named colour",
      ),
      invalid(`<circle fill="white" />`, "white", "named colour"),
      invalid(
        "<p style={{ borderTopColor: `navy` }} />",
        "navy",
        "named colour",
      ),
      invalid(
        "const cls = `p-4 ${active ? 'x' : ''} bg-emerald-300`;",
        "bg-emerald-300",
        "Tailwind palette class",
      ),
    ],
  });
});

test("rawColours finds every raw colour in a class list", () => {
  const hits = rawColours(
    "bg-surface #abc text-red-500 rgb(1 2 3) bg-error/50",
    new Set(tokens),
  );
  assert.deepEqual(
    hits.map((h) => h.value),
    ["#abc", "text-red-500", "rgb(", "bg-error/50"],
  );
});

// The repository's own ESLint config applies the rule to components, pages
// and domain code, so `npm run lint` fails on a raw colour there.
test("the repository lint config fails a component with a raw colour", async () => {
  const eslint = new ESLint();
  const bad = `export function Badge() {\n  return <span className="bg-blue-500" style={{ color: "#ff0000" }} />;\n}\n`;
  for (const file of [
    "components/Badge.tsx",
    "app/badge/page.tsx",
    "lib/badge.ts",
  ]) {
    const code = file.endsWith(".ts")
      ? `export const badge = "bg-blue-500 #ff0000";\n`
      : bad;
    const [result] = await eslint.lintText(code, { filePath: file });
    const ids = result.messages.map((m) => m.ruleId);
    assert.equal(
      ids.filter((id) => id === "design-tokens/no-raw-colour").length,
      2,
      file + ": " + JSON.stringify(result.messages),
    );
  }
  const [good] = await eslint.lintText(
    `export function Badge() {\n  return <span className="bg-primary-container text-on-primary-container" />;\n}\n`,
    { filePath: "components/Badge.tsx" },
  );
  assert.deepEqual(
    good.messages.filter((m) => m.ruleId === "design-tokens/no-raw-colour"),
    [],
  );
});
