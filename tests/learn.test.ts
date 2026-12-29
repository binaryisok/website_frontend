import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  contents,
  isCorrect,
  lessons,
  loadSection,
  progress,
  saveSection,
} from "../lib/lessons";

const lesson = lessons["maxima-minima"];
function memory(initial?: string) {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set("jee.learn.v1.maxima-minima", initial);
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

test("lesson follows the design: second derivative test with example and check", () => {
  assert.equal(lesson.title, "Maxima and Minima");
  assert.equal(lesson.subject, "Mathematics");
  const second = lesson.sections[1];
  assert.equal(second.title, "Second derivative test");
  assert.match(second.theorem!, /f''\(c\) < 0/);
  assert.equal(second.example?.steps.length, 2);
  assert.equal(second.check?.choices.length, 4);
  for (const section of lesson.sections)
    if (section.check)
      assert.ok(section.check.key >= 0 && section.check.key < 4);
});

test("worked example carries the exam label from the design", () => {
  assert.equal(lesson.sections[1].example?.source, "JEE Main");
});

test("contents marks sections before, at and after the current one", () => {
  assert.deepEqual(contents(lesson, 1), [
    { title: "1. First derivative test", state: "done" },
    { title: "2. Second derivative test", state: "current" },
    { title: "3. Absolute extrema on a closed interval", state: "next" },
  ]);
  assert.deepEqual(
    contents(lesson, 0).map((entry) => entry.state),
    ["current", "next", "next"],
  );
  assert.deepEqual(
    contents(lesson, 2).map((entry) => entry.state),
    ["done", "done", "current"],
  );
});

test("progress counts the current section as reached", () => {
  assert.deepEqual(
    lesson.sections.map((_, i) => progress(lesson, i)),
    [33, 67, 100],
  );
});

test("concept check grades only the keyed choice", () => {
  const check = lesson.sections[1].check!;
  assert.deepEqual(
    check.choices.map((_, i) => isCorrect(check, i)),
    [false, false, true, false],
  );
});

test("saved section is restored and invalid values fall back to the start", () => {
  const storage = memory();
  assert.equal(loadSection(storage, lesson), 0);
  saveSection(storage, lesson, 2);
  assert.equal(storage.data.get("jee.learn.v1.maxima-minima"), "2");
  assert.equal(loadSection(storage, lesson), 2);
  for (const bad of ["3", "-1", "1.5", "x", ""])
    assert.equal(loadSection(memory(bad), lesson), 0, bad);
  assert.throws(() => saveSection(storage, lesson, 3), RangeError);
  assert.throws(() => saveSection(storage, lesson, -1), RangeError);
});

test("learn screen uses design tokens only, with no ad-hoc colours", () => {
  for (const file of ["components/Learn.tsx", "app/learn/page.tsx"]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, file);
    assert.doesNotMatch(
      source,
      /(?:bg|text|border|ring|outline|fill|stroke)-\[/,
      file,
    );
  }
});
