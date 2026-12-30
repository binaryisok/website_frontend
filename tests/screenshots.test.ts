import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { readme } from "../e2e/screens/readme";
import { out as dir, screens, widths } from "../e2e/screens/screens";

function pages(path = "app", base = ""): string[] {
  return readdirSync(path, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory())
      return pages(join(path, entry.name), `${base}/${entry.name}`);
    return entry.name === "page.tsx" ? [base || "/"] : [];
  });
}

test("every page route in app/ has a screen", () => {
  const captured = new Set(screens.map((s) => s.route));
  for (const route of pages()) assert.ok(captured.has(route), route);
  // "not-found" is the 404 page Next renders for unknown addresses.
  for (const route of captured)
    if (route !== "not-found")
      assert.ok(pages().includes(route), "no page for " + route);
});

test("screen files and addresses are unique", () => {
  assert.equal(new Set(screens.map((s) => s.file)).size, screens.length);
  assert.equal(new Set(screens.map((s) => s.path)).size, screens.length);
});

test("both widths are 1440 and 390", () => {
  assert.deepEqual(
    widths.map((w) => w.width),
    [1440, 390],
  );
});

test("docs/screenshots/web holds exactly one PNG per screen at each width", () => {
  for (const { dir: width } of widths) {
    const files = readdirSync(join(dir, width)).sort();
    assert.deepEqual(files, screens.map((s) => s.file + ".png").sort(), width);
    for (const file of files) {
      const png = readFileSync(join(dir, width, file));
      assert.equal(png.toString("hex", 1, 4), "504e47", file);
    }
  }
});

test("the README names each screen, both widths and a real commit", () => {
  const text = readFileSync(join(dir, "README.md"), "utf8");
  const commit = /Taken at commit `([0-9a-f]{40})`/.exec(text)?.[1];
  assert.ok(commit, "commit line");
  // CI checks out one commit, so the captured commit is only checked locally.
  const shallow = execFileSync(
    "git",
    ["rev-parse", "--is-shallow-repository"],
    {
      encoding: "utf8",
    },
  ).trim();
  if (shallow === "false")
    execFileSync("git", ["merge-base", "--is-ancestor", commit, "HEAD"]);
  for (const s of screens) {
    assert.match(
      text,
      new RegExp(`^\\| ${s.name.replace(/[()]/g, "\\$&")} +\\|`, "m"),
      s.name,
    );
    for (const w of widths)
      assert.ok(text.includes(`(${w.dir}/${s.file}.png)`), w.dir + s.file);
  }
  assert.ok(existsSync("scripts/screenshots.ts"));
  assert.ok(text.includes("`npm run screenshots`"), "recapture command");
});

test("npm run screenshots runs the capture script", () => {
  const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
  assert.equal(scripts.screenshots, "tsx scripts/screenshots.ts");
});

test("readme() renders a row per screen with a link per width", () => {
  const text = readme({ commit: "a".repeat(40), subject: "s", date: "d" });
  const rows = text
    .split("\n")
    .filter((l) => l.includes("/mobile/") || l.includes("](mobile/"));
  assert.equal(rows.length, screens.length);
  assert.match(text, /desktop 1440×900 and mobile 390×844/);
});
