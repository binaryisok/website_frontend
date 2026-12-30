import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import config from "../tailwind.config.mjs";
import {
  DEFAULTS,
  STORAGE_KEY,
  applyPreferences,
  attributesFor,
  loadPreferences,
  options,
  parsePreferences,
  preferenceScript,
  resolvedTheme,
  savePreferences,
  type Preferences,
} from "../lib/preferences";

function memory(initial?: string) {
  const items = new Map<string, string>();
  if (initial !== undefined) items.set(STORAGE_KEY, initial);
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

const every: Preferences[] = options.theme.flatMap((theme) =>
  options.textSize.flatMap((textSize) =>
    options.motion.map((motion) => ({ theme, textSize, motion })),
  ),
);

test("missing, malformed or unknown values fall back to the defaults", () => {
  assert.deepEqual(DEFAULTS, {
    theme: "dark",
    textSize: "default",
    motion: "system",
  });
  for (const raw of [null, "", "{", "null", "42", '"light"', "[]"])
    assert.deepEqual(parsePreferences(raw), DEFAULTS, String(raw));
  assert.deepEqual(
    parsePreferences(
      JSON.stringify({ theme: "sepia", textSize: "larger", extra: 1 }),
    ),
    { theme: "dark", textSize: "larger", motion: "system" },
  );
});

test("preferences round-trip through storage", () => {
  const storage = memory();
  for (const preferences of every) {
    assert.equal(savePreferences(storage, preferences), true);
    assert.deepEqual(loadPreferences(storage), preferences);
  }
  assert.deepEqual([...storage.items.keys()], [STORAGE_KEY]);
});

test("unavailable storage loads the defaults and reports a failed save", () => {
  const blocked = {
    getItem: () => {
      throw new Error("SecurityError");
    },
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
  };
  assert.deepEqual(loadPreferences(blocked), DEFAULTS);
  assert.equal(
    savePreferences(blocked, { ...DEFAULTS, theme: "light" }),
    false,
  );
});

test("Match device follows the device theme; explicit themes ignore it", () => {
  assert.equal(resolvedTheme("system", true), "light");
  assert.equal(resolvedTheme("system", false), "dark");
  for (const light of [true, false]) {
    assert.equal(resolvedTheme("dark", light), "dark");
    assert.equal(resolvedTheme("light", light), "light");
  }
});

test("only non-default text size and forced reduced motion add attributes", () => {
  assert.deepEqual(attributesFor(DEFAULTS, true), { theme: "dark" });
  assert.deepEqual(
    attributesFor(
      { theme: "system", textSize: "large", motion: "reduce" },
      true,
    ),
    { theme: "light", textSize: "large", motion: "reduce" },
  );
  const root = { dataset: {} as DOMStringMap };
  applyPreferences(
    root,
    { theme: "light", textSize: "larger", motion: "reduce" },
    false,
  );
  assert.deepEqual(
    { ...root.dataset },
    { theme: "light", textSize: "larger", motion: "reduce" },
  );
  applyPreferences(root, DEFAULTS, false);
  assert.deepEqual({ ...root.dataset }, { theme: "dark" });
});

// Runs the inline layout script against a stored value and a device theme.
function runScript(stored: string | null, light: boolean, throws = false) {
  const dataset: Record<string, string> = {};
  runInNewContext(preferenceScript, {
    document: { documentElement: { dataset } },
    localStorage: {
      getItem(key: string) {
        if (throws) throw new Error("SecurityError");
        return key === STORAGE_KEY ? stored : null;
      },
    },
    matchMedia: (query: string) => ({
      matches: query === "(prefers-color-scheme: light)" && light,
    }),
  });
  return dataset;
}

test("the inline script applies the same attributes as applyPreferences", () => {
  for (const light of [true, false]) {
    for (const preferences of every)
      assert.deepEqual(
        runScript(JSON.stringify(preferences), light),
        attributesFor(preferences, light),
        JSON.stringify(preferences),
      );
    for (const raw of [null, "{", "42", '{"theme":"sepia","motion":1}'])
      assert.deepEqual(
        runScript(raw, light),
        attributesFor(DEFAULTS, light),
        String(raw),
      );
  }
  assert.deepEqual(runScript(null, true, true), { theme: "dark" });
});

test("the root layout runs the script with the request nonce before paint", () => {
  const layout = readFileSync("app/layout.tsx", "utf8");
  assert.match(layout, /<head>\s*<script\s+nonce=\{nonce\}/);
  assert.match(layout, /__html: preferenceScript/);
  assert.match(layout, /<html lang="en" suppressHydrationWarning>/);
  assert.match(layout, /<PreferencesSync \/>/);
});

test("styles cover every theme, text size and motion attribute", () => {
  const tokens = readFileSync("styles/tokens.css", "utf8");
  assert.match(tokens, /:root,\s*\[data-theme="dark"\] \{/);
  assert.match(tokens, /\[data-theme="light"\] \{/);
  const css = readFileSync("app/globals.css", "utf8");
  assert.match(
    css,
    /html\[data-text-size="large"\] \{\s+--text-scale: 1\.125;\s+font-size: 112\.5%;/,
  );
  assert.match(
    css,
    /html\[data-text-size="larger"\] \{\s+--text-scale: 1\.25;\s+font-size: 125%;/,
  );
  // Forced reduced motion repeats the prefers-reduced-motion rules.
  const forced = css.slice(css.indexOf('  [data-motion="reduce"],'));
  assert.match(
    forced,
    /\[data-motion="reduce"\] ::after \{\s+animation-duration: var\(--duration-reduced\) !important;\s+animation-iteration-count: 1 !important;\s+transition-duration: var\(--duration-reduced\) !important;\s+transition-property:\s+opacity, color, background-color, border-color !important;\s+scroll-behavior: auto !important;/,
  );
  assert.match(
    forced,
    /\[data-motion="reduce"\] :is\(\.enter, \.flashcard, \.account dialog\[open\]\) \{\s+animation-name: fade-in !important;/,
  );
});

test("token type sizes and line heights scale with --text-scale", () => {
  const sizes = config.theme.extend.fontSize as Record<
    string,
    [string, { lineHeight: string }]
  >;
  assert.ok(Object.keys(sizes).length > 0);
  for (const [name, [size, { lineHeight }]] of Object.entries(sizes)) {
    assert.match(
      size,
      /^calc\(\d+(\.\d+)?px \* var\(--text-scale, 1\)\)$/,
      name,
    );
    assert.match(
      lineHeight,
      /^calc\(\d+(\.\d+)?px \* var\(--text-scale, 1\)\)$/,
      name,
    );
  }
});

test("display settings use design tokens only, with no ad-hoc colours", () => {
  for (const file of [
    "components/DisplaySettings.tsx",
    "app/settings/display/page.tsx",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, file);
    assert.doesNotMatch(source, /(?:bg|text|border)-\[/, file);
  }
});
