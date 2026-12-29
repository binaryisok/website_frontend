import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { collections, search } from "../lib/library";

test("each subject set is a collection with solved counts once attempted", () => {
  const list = collections({ physics: [1, 0] });
  assert.deepEqual(
    list.map((c) => [c.id, c.total, c.solved, c.href]),
    [
      ["physics", 2, 1, "/practice/physics"],
      ["chemistry", 2, undefined, "/practice/chemistry"],
      ["mathematics", 2, undefined, "/practice/mathematics"],
      ["missed", 1, undefined, "/review"],
      ["pyq", 1, undefined, "/pyq"],
    ],
  );
  assert.equal(list[3].title, "Missed questions");
  assert.equal(list[4].title, "JEE Advanced 2024 · Paper 1");
});

test("missed collection spans subjects and disappears when all correct", () => {
  const mixed = collections({ physics: [1, 0], chemistry: [1, 1] });
  const missed = mixed.find((c) => c.id === "missed");
  assert.deepEqual(missed?.subjects, ["physics", "chemistry"]);
  assert.equal(missed?.total, 3);
  const clean = collections({ physics: [1, 2] });
  assert.equal(clean[0].solved, 2);
  assert.equal(
    clean.some((c) => c.id === "missed"),
    false,
  );
});

test("search matches title and subject words, case-insensitively", () => {
  const list = collections({});
  assert.deepEqual(
    search(list, "chem").map((c) => c.id),
    ["chemistry"],
  );
  assert.deepEqual(
    search(list, "  ADVANCED  mathematics ").map((c) => c.id),
    ["pyq"],
  );
  assert.equal(search(list, "").length, list.length);
  assert.deepEqual(search(list, "organic"), []);
});

test("library screen uses design tokens only, with no ad-hoc colours", () => {
  for (const file of ["components/Library.tsx", "app/library/page.tsx"]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, file);
    assert.doesNotMatch(source, /(?:bg|text|border)-\[/, file);
  }
});
