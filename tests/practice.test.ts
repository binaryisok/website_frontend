import test from "node:test";
import assert from "node:assert/strict";
import { sets, subjectFor } from "../lib/questions";
import { score } from "../lib/practice";
for (const [id, { questions }] of Object.entries(sets)) {
  test(id + " content and grading", () => {
    assert.match(id, /^[a-z]+$/);
    assert.equal(
      new Set(questions.map((q) => q.prompt)).size,
      questions.length,
    );
    for (const q of questions) {
      assert.equal(new Set(q.choices).size, 4);
      assert.ok(q.solution && q.choices[q.key]);
    }
    assert.equal(
      score(
        questions,
        questions.map((q) => q.key),
      ),
      questions.length,
    );
    assert.equal(
      score(
        questions,
        questions.map((q) => (q.key + 1) % 4),
      ),
      0,
    );
    for (const bad of [[], [0, -1], [4, 1], [1.5, 2]])
      assert.throws(() => score(questions, bad), RangeError);
  });
}
test("unknown subject", () =>
  assert.equal(subjectFor("constructor"), undefined));
