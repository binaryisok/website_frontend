import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sets } from "../lib/questions";
import { deckStatus, decks, plural, summary } from "../lib/review";

const correct = (id: string) => sets[id].questions.map((q) => q.key);

test("decks follow the bundled sets with due, solved and new counts", () => {
  assert.deepEqual(
    decks({ physics: [1, 0], chemistry: correct("chemistry") }).map((d) => [
      d.id,
      d.title,
      d.total,
      d.due,
      d.solved,
      d.fresh,
    ]),
    [
      ["physics", "Motion & energy", 2, 1, 1, 0],
      ["chemistry", "Equilibrium & acids", 2, 0, 2, 0],
      ["mathematics", "Roots & derivatives", 2, 0, 0, 2],
    ],
  );
});

test("summary totals due questions, minutes, accuracy and the next deck", () => {
  const empty = summary(decks({}));
  assert.deepEqual(empty, {
    due: 0,
    minutes: 0,
    fresh: 6,
    correct: 0,
    answered: 0,
    accuracy: undefined,
    next: undefined,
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
  // Chemistry has every question missed, so it comes before physics.
  assert.equal(mixed.next, "chemistry");
});

test("deck status names new, due and all-correct decks", () => {
  const [physics, chemistry, mathematics] = decks({
    physics: [1, 0],
    chemistry: correct("chemistry"),
  });
  assert.equal(deckStatus(physics), "1 due · 1 solved");
  assert.equal(deckStatus(chemistry), "2 solved · all correct");
  assert.equal(deckStatus(mathematics), "2 new questions");
  assert.equal(plural(1, "question"), "1 question");
});

test("review screen uses design tokens only, with no ad-hoc colours", () => {
  for (const file of ["components/History.tsx", "app/review/page.tsx"]) {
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
