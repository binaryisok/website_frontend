import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { tools } from "../lib/home";
import { commands } from "../lib/shell";

test("every study tool opens a page route in app/", () => {
  for (const tool of tools)
    assert.ok(
      existsSync(join("app", tool.href, "page.tsx")),
      tool.href + " has no page",
    );
});

test("study tools have unique ids, labels and addresses", () => {
  for (const key of ["id", "label", "href"] as const)
    assert.equal(new Set(tools.map((t) => t[key])).size, tools.length, key);
});

test("every study tool is also in the command palette", () => {
  const hrefs = new Set(commands.map((c) => c.href));
  for (const tool of tools) assert.ok(hrefs.has(tool.href), tool.href);
});

test("descriptions are single sentences in the calm copy style", () => {
  for (const { about } of tools) {
    assert.match(about, /^[A-Z][^.!]*\.$/, about);
    assert.doesNotMatch(about, /Please|Sorry|Unable to|Invalid/, about);
  }
});
