import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DAY,
  HOUR,
  MINUTE,
  answer,
  cards,
  clearSchedule,
  dueCards,
  grade,
  grades,
  intervalLabel,
  intervalWords,
  loadSchedule,
  nextDue,
  nextInterval,
  restore,
  saveSchedule,
  start,
  tally,
  undo,
} from "../lib/flashcards";

const results = { physics: [1, 0], chemistry: [1, 1] };

function memory(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value;
    },
    removeItem: (key: string) => {
      delete data[key];
    },
  };
}

test("cards are the missed questions with their correct choice as answer", () => {
  const list = cards(results);
  assert.deepEqual(
    list.map((c) => [c.id, c.subject, c.topic, c.answer]),
    [
      ["physics.1", "Physics", "Motion & energy", "4"],
      ["chemistry.0", "Chemistry", "Equilibrium & acids", "Towards NH₃"],
      ["chemistry.1", "Chemistry", "Equilibrium & acids", "3"],
    ],
  );
  assert.match(list[0].prompt, /doubles its momentum/);
  assert.match(list[0].solution, /K = p²/);
  assert.deepEqual(cards({}), []);
});

test("the first grades follow the reference intervals", () => {
  assert.deepEqual(
    grades.map((g) => [
      g.label,
      g.key,
      intervalLabel(nextInterval(undefined, g.grade)),
    ]),
    [
      ["Again", "1", "<1m"],
      ["Hard", "2", "6m"],
      ["Good", "3", "1d"],
      ["Easy", "4", "4d"],
    ],
  );
});

test("later reviews grow from the previous interval", () => {
  const good = { due: 0, interval: DAY };
  assert.equal(nextInterval(good, "again"), MINUTE);
  assert.equal(nextInterval(good, "hard"), 1.2 * DAY);
  assert.equal(nextInterval(good, "good"), 2.5 * DAY);
  assert.equal(nextInterval(good, "easy"), 4 * DAY);
  assert.equal(nextInterval({ due: 0, interval: 4 * DAY }, "easy"), 13 * DAY);
  // After Again, Good starts over at a day rather than 2.5 minutes.
  assert.equal(nextInterval({ due: 0, interval: MINUTE }, "good"), DAY);
});

test("interval labels and words", () => {
  assert.equal(intervalLabel(30_000), "<1m");
  assert.equal(intervalLabel(6 * MINUTE), "6m");
  assert.equal(intervalLabel(3 * HOUR), "3h");
  assert.equal(intervalLabel(2.5 * DAY), "3d");
  assert.equal(intervalLabel(45 * DAY), "2mo");
  assert.equal(intervalWords(MINUTE), "under a minute");
  assert.equal(intervalWords(6 * MINUTE), "6 minutes");
  assert.equal(intervalWords(DAY), "1 day");
  assert.equal(intervalWords(4 * DAY), "4 days");
});

test("a graded card is not due until its interval has passed", () => {
  const now = 5_000_000;
  const schedule = grade({}, "chemistry.0", "good", now);
  assert.deepEqual(schedule["chemistry.0"], { due: now + DAY, interval: DAY });
  assert.deepEqual(
    dueCards(results, schedule, now).map((c) => c.id),
    ["physics.1", "chemistry.1"],
  );
  assert.equal(dueCards(results, schedule, now + DAY).length, 3);
  assert.equal(nextDue(cards(results), schedule), now + DAY);
  assert.equal(nextDue(cards(results), {}), undefined);
});

test("Again keeps a card in the session and the other grades finish it", () => {
  let session = start(cards(results));
  assert.equal(session.total, 3);
  session = answer(session, "again");
  assert.deepEqual(session.queue, ["chemistry.0", "chemistry.1", "physics.1"]);
  assert.deepEqual(session.done, []);
  session = answer(session, "good");
  session = answer(session, "easy");
  session = answer(session, "hard");
  assert.deepEqual(session.queue, []);
  assert.deepEqual(session.done, ["chemistry.0", "chemistry.1", "physics.1"]);
  assert.deepEqual(tally(session), { again: 1, hard: 1, good: 1, easy: 1 });
  // Grading an empty queue changes nothing.
  assert.equal(answer(session, "good"), session);
});

test("undo puts the last card back and restores its schedule entry", () => {
  const before = { due: 10, interval: DAY };
  let session = start(cards(results));
  session = answer(session, "good", undefined);
  session = answer(session, "again", before);
  const undone = undo(session);
  assert.deepEqual(undone.queue, ["chemistry.0", "chemistry.1"]);
  assert.deepEqual(undone.done, ["physics.1"]);
  assert.equal(undone.log.length, 1);
  const twice = undo(undone);
  assert.deepEqual(twice, start(cards(results)));
  assert.equal(undo(twice), twice);

  const graded = grade({ "chemistry.0": before }, "chemistry.0", "again", 0);
  assert.deepEqual(restore(graded, "chemistry.0", before), {
    "chemistry.0": before,
  });
  assert.deepEqual(restore(grade({}, "physics.1", "good", 0), "physics.1"), {});
});

test("the schedule round-trips through storage and drops bad entries", () => {
  const storage = memory();
  assert.deepEqual(loadSchedule(storage), {});
  const schedule = grade({}, "physics.1", "good", 7);
  assert.equal(saveSchedule(storage, schedule), true);
  assert.deepEqual(loadSchedule(storage), schedule);
  storage.setItem(
    "jee.review.v1",
    JSON.stringify({
      "physics.1": { due: 1, interval: 2 },
      "chemistry.0": { due: "soon", interval: 2 },
      "chemistry.1": { due: 1, interval: 0 },
      "mathematics.0": null,
    }),
  );
  assert.deepEqual(loadSchedule(storage), {
    "physics.1": { due: 1, interval: 2 },
  });
  for (const raw of ["{", "[]", "3", "null"]) {
    storage.setItem("jee.review.v1", raw);
    assert.deepEqual(loadSchedule(storage), {}, raw);
  }
  clearSchedule(storage);
  assert.equal(storage.getItem("jee.review.v1"), null);
  const full = {
    setItem() {
      throw new Error("quota");
    },
  };
  assert.equal(saveSchedule(full, schedule), false);
});

test("the session screen uses the srs colours through semantic tokens", () => {
  const source = readFileSync("components/Flashcards.tsx", "utf8");
  assert.match(source, /again: "text-error"/);
  assert.match(source, /hard: "text-warning"/);
  assert.match(source, /easy: "text-success"/);
  const css = readFileSync("app/globals.css", "utf8");
  assert.match(
    css,
    /\.flashcard \{\s*animation: flip var\(--duration-flip\) var\(--ease-standard\);/,
  );
  // Reduced motion turns the flip into a crossfade.
  assert.match(css, /\.enter,\s*\.flashcard,[\s\S]*?animation-name: fade-in/);
  const tokens = JSON.parse(readFileSync("design-system/tokens.json", "utf8"));
  for (const theme of ["dark", "light"]) {
    const color = tokens.color[theme];
    assert.equal(color.srs.again.$value, color.error.$value, theme);
    assert.equal(color.srs.hard.$value, color.warning.$value, theme);
    assert.equal(color.srs.good.$value, color.primary.$value, theme);
    assert.equal(color.srs.easy.$value, color.success.$value, theme);
  }
});
