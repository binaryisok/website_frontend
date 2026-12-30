import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sets } from "../lib/questions";
import { lessons, savedSection } from "../lib/lessons";
import { dueLabel, greeting, today } from "../lib/today";
import { misses } from "../lib/history";
import { DAY, cardId, grade } from "../lib/flashcards";

const correct = (id: string) => sets[id].questions.map((q) => q.key);

test("greeting follows the hour of the day", () => {
  assert.equal(greeting(undefined), "Welcome back");
  assert.equal(greeting(4), "Good evening");
  assert.equal(greeting(5), "Good morning");
  assert.equal(greeting(11), "Good morning");
  assert.equal(greeting(12), "Good afternoon");
  assert.equal(greeting(16), "Good afternoon");
  assert.equal(greeting(17), "Good evening");
  assert.equal(greeting(23), "Good evening");
});

test("first day has no lesson progress and no attempted sets", () => {
  const view = today({}, undefined);
  assert.equal(view.firstDay, true);
  assert.equal(view.continueLearning.percent, 0);
  assert.deepEqual(view.due, { count: 0, minutes: 0, href: "/review" });
  assert.equal(today({}, 0).firstDay, false);
  assert.equal(today({ physics: [1, 0] }, undefined).firstDay, false);
});

test("continue learning shows the lesson and the share of it read", () => {
  const view = today({}, 1);
  assert.deepEqual(view.continueLearning, {
    title: "Maxima and Minima",
    subject: "Mathematics",
    href: "/learn",
    percent: 67,
  });
  assert.equal(today({}, 0).continueLearning.percent, 33);
});

test("flashcards due counts missed questions still due, with minutes", () => {
  const results = { physics: [1, 0], chemistry: [1, 1] };
  const view = today(results, undefined);
  assert.deepEqual(view.due, { count: 3, minutes: 3, href: "/review/session" });
  assert.equal(dueLabel(view.due), "3 due · ~3 min");
  // A graded card leaves the due count until its next review.
  const schedule = grade(
    {},
    cardId("physics", misses("physics", [1, 0])[0]),
    "good",
    0,
  );
  assert.equal(today(results, undefined, schedule, 1).due.count, 2);
  assert.equal(today(results, undefined, schedule, 30 * DAY).due.count, 3);
  assert.equal(
    dueLabel(today({ physics: correct("physics") }, 0).due),
    "All caught up",
  );
});

test("today's plan has a lesson, the next practice set and a review", () => {
  const fresh = today({}, 0).plan;
  assert.deepEqual(
    fresh.map((item) => [item.kind, item.label, item.href, item.done]),
    [
      ["Lesson", "Maxima and Minima", "/learn", false],
      [
        "Practice",
        "2 questions on Motion & energy",
        "/practice/physics",
        false,
      ],
      ["Review", "Missed questions", "/review", false],
    ],
  );
  const last = lessons["maxima-minima"].sections.length - 1;
  const busy = today({ physics: [1, 0] }, last).plan;
  assert.equal(busy[0].done, true);
  assert.equal(busy[1].href, "/practice/chemistry");
  assert.deepEqual(
    [busy[2].label, busy[2].href, busy[2].done],
    ["1 missed question", "/review/session", false],
  );
  const all = Object.fromEntries(
    Object.keys(sets).map((id) => [id, correct(id)]),
  );
  const finished = today(all, 0).plan;
  assert.equal(finished[1].done, true);
  assert.equal(finished[2].done, true);
});

test("subject mastery rings use the latest score per subject", () => {
  assert.deepEqual(
    today({ physics: [1, 0], chemistry: correct("chemistry") }, 0).mastery,
    [
      { id: "physics", name: "Physics", percent: 50 },
      { id: "chemistry", name: "Chemistry", percent: 100 },
      { id: "mathematics", name: "Mathematics", percent: undefined },
    ],
  );
});

test("saved lesson section is undefined until the lesson is opened", () => {
  const lesson = lessons["maxima-minima"];
  const storage = (value: string | null) => ({ getItem: () => value });
  assert.equal(savedSection(storage(null), lesson), undefined);
  assert.equal(savedSection(storage("2"), lesson), 2);
  assert.equal(savedSection(storage("99"), lesson), 0);
});

test("today screen uses design tokens only, with no ad-hoc colours", () => {
  for (const file of ["components/Today.tsx", "app/dashboard/page.tsx"]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, file);
    assert.doesNotMatch(source, /(?:bg|text|border)-\[/, file);
  }
});
