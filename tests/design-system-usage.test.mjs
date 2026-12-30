import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import postcss from "postcss";
import tailwind from "tailwindcss";
import config from "../tailwind.config.mjs";

// Keeps docs/design-system-usage.md true to the token pipeline: every class
// it recommends compiles, every variable exists, and every token is covered.

const doc = readFileSync("docs/design-system-usage.md", "utf8");
const tokens = JSON.parse(readFileSync("design-system/tokens.json", "utf8"));
const tokensCss = readFileSync("styles/tokens.css", "utf8");
const globals = readFileSync("app/globals.css", "utf8");

function section(heading) {
  const start = doc.indexOf("\n" + heading + "\n");
  assert.ok(start >= 0, "section " + heading);
  const rest = doc.slice(start + heading.length + 2);
  const end = rest.search(/^## /m);
  return end < 0 ? rest : rest.slice(0, end);
}
const cells = (line) =>
  line
    .split("|")
    .slice(1, -1)
    .map((c) => c.trim());
const code = (cell) => [...cell.matchAll(/`([^`]+)`/g)].map((m) => m[1]);

// Markdown tables in a block of text, as arrays of rows keyed by header.
function tables(text) {
  const result = [];
  let rows = null;
  for (const line of text.split("\n")) {
    if (!line.startsWith("|")) {
      rows = null;
      continue;
    }
    if (/^\|\s*-/.test(line)) continue;
    if (!rows) {
      rows = { header: cells(line), body: [] };
      result.push(rows);
    } else rows.body.push(cells(line));
  }
  return result.map(({ header, body }) =>
    body.map((row) => Object.fromEntries(header.map((h, i) => [h, row[i]]))),
  );
}

const blocks = (lang) =>
  [...doc.matchAll(new RegExp("```" + lang + "\\n([\\s\\S]*?)```", "g"))].map(
    (m) => m[1],
  );

function resolve(theme, value) {
  while (typeof value === "string" && value.startsWith("{"))
    value = value
      .slice(1, -1)
      .split(".")
      .reduce((o, k) => o[k], tokens).$value;
  return String(value).toLowerCase();
}
const named = (group) =>
  Object.keys(group).filter(
    (k) => !k.startsWith("$") && group[k].$value !== undefined,
  );
const semantic = named(tokens.color.dark);
const nested = Object.keys(tokens.color.dark).filter(
  (k) => !k.startsWith("$") && tokens.color.dark[k].$value === undefined,
);
const value = (theme, path) =>
  resolve(
    theme,
    path.split(".").reduce((o, k) => o[k], tokens.color[theme]).$value,
  );

async function compile(classes) {
  const content = [{ raw: classes.join(" "), extension: "html" }];
  const result = await postcss([tailwind({ ...config, content })]).process(
    globals,
    { from: undefined },
  );
  return result.css;
}
const selector = (name) => "." + name.replace(/[^\w-]/g, "\\$&");
// True when the stylesheet has a rule for exactly this class name.
const defines = (css, name) =>
  css
    .split(selector(name))
    .slice(1)
    .some((after) => !/^[\w-]/.test(after));

const exampleClasses = [
  ...new Set(
    blocks("tsx").flatMap((block) =>
      [...block.matchAll(/className="([^"]+)"/g)].flatMap((m) =>
        m[1].split(/\s+/),
      ),
    ),
  ),
];
const tableClasses = [
  ...new Set(
    tables(doc)
      .flat()
      .flatMap((row) => (row.Class ? code(row.Class) : []))
      .filter((c) => /^[a-z]/.test(c) && !c.startsWith("var(")),
  ),
];

test("every class in the examples and Class columns compiles", async () => {
  assert.ok(exampleClasses.length > 40, "examples have classes");
  assert.ok(tableClasses.length > 40, "tables have classes");
  const css = await compile([...exampleClasses, ...tableClasses]);
  for (const name of [...exampleClasses, ...tableClasses])
    assert.ok(defines(css, name), name + " generates CSS");
});

test("the warnings about opacity modifiers and the Tailwind palette hold", async () => {
  const css = await compile(["bg-primary/10", "text-error/50", "bg-blue-500"]);
  assert.ok(!defines(css, "bg-primary/10"));
  assert.ok(!defines(css, "text-error/50"));
  assert.ok(defines(css, "bg-blue-500"));
  assert.ok(!css.includes(".p-7"), "p-7 only appears when used");
  assert.match(await compile(["p-7"]), /\.p-7 \{\s*padding: 1\.75rem/);
});

test("every CSS variable the guide names exists in styles/tokens.css", () => {
  const names = [...doc.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]);
  assert.ok(names.length > 5);
  for (const name of names)
    assert.ok(tokensCss.includes(name + ":"), name + " is defined");
  for (const prefix of doc.matchAll(/`(--[\w]+-)\*`/g))
    assert.ok(tokensCss.includes(prefix[1]), prefix[1] + " has variables");
});

test("examples use no raw colour values", () => {
  for (const block of [...blocks("tsx"), ...blocks("css")])
    assert.doesNotMatch(block, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
});

test("the colour section covers every semantic and voice token", () => {
  const colour = section("## Colour");
  const listed = new Set(
    tables(colour)
      .flat()
      .flatMap((row) =>
        Object.entries(row)
          .filter(([h]) => h !== "Class" && h !== "Job")
          .flatMap(([, cell]) => code(cell)),
      ),
  );
  for (const name of semantic) assert.ok(listed.has(name), name + " listed");
  for (const name of named(tokens.color.dark.voice))
    assert.ok(colour.includes("var(--voice-" + name + ")"), name);
});

test("stand-ins match their domain tokens in both themes", () => {
  const rows = tables(
    section("## Colour")
      .split("### Domain colours that have a web stand-in")[1]
      .split("### Domain colours with no web equivalent")[0],
  )[0];
  const covered = [];
  for (const row of rows) {
    const [target] = code(row.Use);
    assert.ok(semantic.includes(target), target);
    for (const path of code(row["Domain token"])) {
      covered.push(path);
      for (const theme of ["dark", "light"])
        assert.equal(
          value(theme, path),
          value(theme, target),
          theme + " " + path,
        );
    }
  }
  const missing = section("## Colour").split(
    "### Domain colours with no web equivalent",
  )[1];
  const absent = code(missing.trim().split("\n\n")[0]).filter((c) =>
    nested.includes(c.split(".")[0]),
  );
  for (const path of absent) {
    const leaf = path.split(".")[1];
    assert.ok(!tokensCss.includes("-" + leaf + ":"), path + " not emitted");
    assert.ok(
      semantic.every((name) =>
        ["dark", "light"].some(
          (theme) => value(theme, path) !== value(theme, name),
        ),
      ),
      path + " has no semantic equal in both themes",
    );
  }
  const all = nested
    .filter((group) => group !== "voice")
    .flatMap((group) =>
      named(tokens.color.dark[group]).map((k) => group + "." + k),
    );
  assert.deepEqual([...covered, ...absent].sort(), all.sort());
});

test("type and radius tables list every token with its class", () => {
  const typeRows = tables(section("## Typography"))[0];
  assert.deepEqual(
    typeRows.map((row) => code(row.Token)[0]),
    Object.keys(tokens.type).filter((k) => !k.startsWith("$")),
  );
  for (const row of typeRows)
    assert.equal(code(row.Class)[0], "text-" + code(row.Token)[0]);
  const radiusRows = tables(section("## Radius"))[0];
  assert.deepEqual(
    radiusRows.map((row) => code(row.Token)[0]),
    Object.keys(tokens.radius).filter((k) => !k.startsWith("$")),
  );
  for (const row of radiusRows)
    assert.equal(code(row.Class)[0], "rounded-" + code(row.Token)[0]);
});

test("the spacing keys match tokens.json", () => {
  const listed = section("## Spacing").match(/Token keys are (.+?), where/)[1];
  assert.deepEqual(
    code(listed).sort(),
    Object.keys(tokens.space)
      .filter((k) => !k.startsWith("$"))
      .sort(),
  );
});
