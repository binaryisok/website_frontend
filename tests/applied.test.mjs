import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const doc = readFileSync("design-system/applied.md", "utf8");
const manifest = JSON.parse(
  readFileSync("design-system/screens/manifest.json", "utf8"),
);
const inventory = readFileSync("design-system/screens.md", "utf8");
const statuses = new Set(["Applied", "Partial", "None"]);

// Priority table in screens.md: | # | ID | Screen | Why |
const priority = new Map(
  [...inventory.matchAll(/^\| (\d+) \| (J\d-\d\d) \|/gm)].map((m) => [
    Number(m[1]),
    m[2],
  ]),
);

const cells = (line) =>
  line
    .split("|")
    .slice(1, -1)
    .map((c) => c.trim());
const summary = doc
  .slice(doc.indexOf("## Summary"))
  .split("\n")
  .filter((l) => /^\| \d+ /.test(l))
  .map(cells);

test("summary has one row per Stitch screen, in manifest order", () => {
  assert.deepEqual(
    summary.map((row) => row[1].replaceAll("`", "")),
    manifest.screens.map((s) => s.slug),
  );
  summary.forEach((row, i) => {
    assert.equal(Number(row[0]), i + 1);
    assert.equal(
      row[2],
      priority.get(i + 1),
      row[1] + " ID matches screens.md",
    );
    assert.ok(statuses.has(row[5]), row[1] + " web status " + row[5]);
    assert.ok(statuses.has(row[7]), row[1] + " Android status " + row[7]);
  });
});

test("each screen has a section whose statuses match the summary", () => {
  for (const [n, slug, id, , , web, , android] of summary) {
    const heading = new RegExp(
      "^## " + n + "\\. .+ \\(" + slug + ", " + id + "\\)$",
      "m",
    );
    const start = doc.search(heading);
    assert.ok(start >= 0, "section for " + slug);
    const rest = doc.slice(start + 1);
    const end = rest.search(/^## /m);
    const body = end < 0 ? rest : rest.slice(0, end);
    assert.match(body, new RegExp("\\*\\*Web: " + web + "\\.\\*\\*"), slug);
    assert.match(
      body,
      new RegExp("\\*\\*Android: " + android + "\\.\\*\\*"),
      slug,
    );
    if (web !== "Applied" || android !== "Applied")
      assert.match(body, /Gaps|None\.\*\*/, slug + " lists its gaps");
  }
});

test("every web file the mapping names exists", () => {
  const paths = [
    ...doc.matchAll(/`((?:app|components|lib|e2e|tests|styles)\/[^`\s]+)`/g),
  ]
    .map((m) => m[1])
    // The Android source root is named once; it is not a web path.
    .filter((path) => !path.startsWith("app/src/"));
  assert.ok(paths.length > 20, "the mapping names web files");
  for (const path of new Set(paths)) assert.ok(existsSync(path), path);
});

test("the contract revision read matches contracts/revision", () => {
  const pin = readFileSync("contracts/revision", "utf8").trim();
  const read = doc.match(
    /\(\.\.\/contracts\/revision\) \(`([0-9a-f]{7,40})`\)/,
  );
  assert.ok(read, "the Contracts line names a revision");
  assert.ok(pin.startsWith(read[1]), read[1] + " is a prefix of " + pin);
});

test("the Android revision is pinned to a full commit", () => {
  assert.match(
    doc,
    /binaryisok\/5thbrain-android\/tree\/[0-9a-f]{40}\)/,
    "Android links name a fixed commit",
  );
});

// Every page under app/ is either mapped to a Stitch screen or listed under
// "Screens without Stitch output", so a new screen fails until the map names it.
function pageRoutes(dir = "app", route = "") {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name === "page.tsx") found.push(route || "/");
    if (entry.isDirectory())
      found.push(
        ...pageRoutes(join(dir, entry.name), route + "/" + entry.name),
      );
  }
  return found;
}

test("every page route is named in the map", () => {
  const routes = pageRoutes();
  assert.ok(routes.length > 15, "app/ has page routes");
  for (const route of routes)
    assert.ok(doc.includes("`" + route + "`"), route + " is named");
});
