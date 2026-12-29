import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sets } from "../lib/questions";
import { attempts, chapterTests, mocks, recommend } from "../lib/assessment";

const correct = (id: string) => sets[id].questions.map((q) => q.key);

test("chapter tests and mocks come from the bundled sets and sample paper", () => {
  assert.deepEqual(
    chapterTests().map((t) => [t.id, t.title, t.questions, t.href]),
    Object.entries(sets).map(([id, set]) => [
      id,
      "Chapter test: " + set.topic,
      set.questions.length,
      "/practice/" + id,
    ]),
  );
  assert.equal(chapterTests()[0].title, "Chapter test: Motion & energy");
  assert.deepEqual(mocks(), [
    {
      id: "pyq",
      title: "JEE Advanced 2024 · Paper 1",
      subjects: ["mathematics"],
      questions: 1,
      href: "/pyq",
    },
  ]);
});

test("attempts score the latest stored result for each known set", () => {
  assert.deepEqual(attempts({}), []);
  assert.deepEqual(
    attempts({ physics: [1, 0], chemistry: correct("chemistry"), x: [0] }).map(
      (a) => [a.id, a.score, a.total, a.href],
    ),
    [
      ["physics", 1, 2, "/review"],
      ["chemistry", 2, 2, "/review"],
    ],
  );
});

test("recommendation lists weak areas first, weakest first", () => {
  const pick = recommend({ physics: [1, 0], chemistry: [1, 1] });
  assert.equal(pick.title, "Weak areas");
  assert.deepEqual(pick.subjects, ["chemistry", "physics"]);
  assert.deepEqual(pick.topics, ["Equilibrium & acids", "Motion & energy"]);
  assert.equal(pick.questions, 3);
  assert.equal(pick.href, "/review");
});

test("without weak areas it recommends unstarted sets, then the sample paper", () => {
  const fresh = recommend({ physics: correct("physics") });
  assert.equal(fresh.title, "Chapter tests to start");
  assert.deepEqual(fresh.subjects, ["chemistry", "mathematics"]);
  assert.equal(fresh.questions, 4);
  assert.equal(fresh.href, "/practice/chemistry");
  const solved = recommend(
    Object.fromEntries(Object.keys(sets).map((id) => [id, correct(id)])),
  );
  assert.equal(solved.title, "Sample paper");
  assert.deepEqual(solved.subjects, ["mathematics"]);
  assert.equal(solved.href, "/pyq");
});

test("tests screen uses design tokens only, with no ad-hoc colours", () => {
  for (const file of ["components/Assessment.tsx", "app/assessment/page.tsx"]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, file);
    assert.doesNotMatch(source, /(?:bg|text|border)-\[/, file);
  }
});
