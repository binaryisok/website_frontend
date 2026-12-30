import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sets } from "../lib/questions";
import { deckStatus, decks, plural, summary } from "../lib/review";
import { DAY, grade } from "../lib/flashcards";

const correct = (id: string) => sets[id].questions.map((q) => q.key);

test("decks follow the bundled sets with due, solved and new counts", () => {
  assert.deepEqual(
    decks({ physics: [1, 0], chemistry: correct("chemistry") }).map((d) => [
      d.id,
      d.title,
      d.total,
      d.due,
      d.later,
      d.solved,
      d.fresh,
    ]),
    [
      ["physics", "Motion & energy", 2, 1, 0, 1, 0],
      ["chemistry", "Equilibrium & acids", 2, 0, 0, 2, 0],
      ["mathematics", "Roots & derivatives", 2, 0, 0, 0, 2],
    ],
  );
});

test("summary totals due questions, minutes and accuracy", () => {
  const empty = summary(decks({}));
  assert.deepEqual(empty, {
    due: 0,
    later: 0,
    minutes: 0,
    fresh: 6,
    correct: 0,
    answered: 0,
    accuracy: undefined,
  });
  const mixed = summary(
    decks({
      physics: [1, 0],
      chemistry: [1, 1],
      mathematics: correct("mathematics"),
    }),
  );
  assert.equal(mixed.due, 3);
  assert.equal(mixed.minutes, 3);
  assert.equal(mixed.fresh, 0);
  assert.equal(mixed.correct, 3);
  assert.equal(mixed.answered, 6);
  assert.equal(mixed.accuracy, 50);
});

test("graded flashcards leave the due count until their interval passes", () => {
  const results = { physics: [1, 0], chemistry: [1, 1] };
  const now = 1_000_000;
  const schedule = grade({}, "chemistry.1", "good", now);
  const before = decks(results, schedule, now);
  assert.deepEqual(
    before.map((d) => [d.id, d.due, d.later]),
    [
      ["physics", 1, 0],
      ["chemistry", 1, 1],
      ["mathematics", 0, 0],
    ],
  );
  assert.equal(summary(before).due, 2);
  assert.equal(summary(before).later, 1);
  assert.equal(summary(before).minutes, 2);
  // Solved counts come from the practice result, not the flashcard grades.
  assert.equal(before[1].solved, 0);
  const after = decks(results, schedule, now + DAY);
  assert.equal(summary(after).due, 3);
  assert.equal(summary(after).later, 0);
});

test("deck status names new, due and all-correct decks", () => {
  const [physics, chemistry, mathematics] = decks({
    physics: [1, 0],
    chemistry: correct("chemistry"),
  });
  assert.equal(deckStatus(physics), "1 due · 1 solved");
  assert.equal(deckStatus(chemistry), "2 solved · all correct");
  assert.equal(deckStatus(mathematics), "2 new questions");
  const [scheduled] = decks(
    { physics: [1, 0] },
    grade({}, "physics.1", "easy", 0),
    0,
  );
  assert.equal(deckStatus(scheduled), "1 solved · 1 scheduled");
  assert.equal(plural(1, "question"), "1 question");
});

test("review screen uses design tokens only, with no ad-hoc colours", () => {
  for (const file of [
    "components/History.tsx",
    "app/review/page.tsx",
    "components/Flashcards.tsx",
    "app/review/session/page.tsx",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, file);
    assert.doesNotMatch(source, /(?:bg|text|border)-\[/, file);
  }
});

test("review title sits in a sticky app bar on the page background", () => {
  const source = readFileSync("components/History.tsx", "utf8");
  assert.match(
    source,
    /<header className="sticky top-0 z-10 -mx-4 bg-bg px-4 py-3">\s*<h1[^>]*>Review<\/h1>\s*<\/header>/,
  );
});
