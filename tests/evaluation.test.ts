import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  QUESTION_MAX,
  SCRIPT_MAX_BYTES,
  STATE_GLYPH,
  STATE_TEXT,
  evaluationHtml,
  failureText,
  gradedText,
  gradingKey,
  progressPercent,
  progressText,
  splitScript,
  startResults,
  validateScript,
} from "../lib/evaluation";

const openapi = JSON.parse(readFileSync("contracts/openapi.json", "utf8"));

test("a script splits into questions at Q, Question and numbered lines", () => {
  assert.deepEqual(splitScript("Force = 6"), [
    { label: "Answer", answer: "Force = 6" },
  ]);
  assert.deepEqual(
    splitScript(
      "Name: Asha\r\nQ1. v = u + at\nso v = 20\nQuestion 2: 6 N\nq3)",
    ),
    [
      { label: "Question 1", answer: "Name: Asha\nv = u + at\nso v = 20" },
      { label: "Question 2", answer: "6 N" },
      { label: "Question 3", answer: "" },
    ],
  );
  // With Q markers present, numbered working steps stay inside the answer.
  assert.deepEqual(splitScript("Q1 Steps:\n1. draw\n2) solve\nQ2 done"), [
    { label: "Question 1", answer: "Steps:\n1. draw\n2) solve" },
    { label: "Question 2", answer: "done" },
  ]);
  assert.deepEqual(splitScript("1. 4 cm\n2) 2 m/s\n3.5 is not a marker"), [
    { label: "Question 1", answer: "4 cm" },
    { label: "Question 2", answer: "2 m/s\n3.5 is not a marker" },
  ]);
});

test("validation follows the evaluation contract and the per-minute job limit", () => {
  const body =
    openapi.paths["/v1/evaluations"].post.requestBody.content[
      "application/json"
    ].schema;
  assert.equal(body.properties.script.maxLength, SCRIPT_MAX_BYTES);
  assert.equal(
    validateScript("", 0).error,
    "Choose a text file that contains your answers.",
  );
  assert.equal(
    validateScript("   \n", 4).error,
    "Choose a text file that contains your answers.",
  );
  assert.equal(
    validateScript("x", SCRIPT_MAX_BYTES + 1).error,
    "Choose a text file of 8000 bytes or less.",
  );
  assert.equal(
    validateScript("a\0b", 3).error,
    "Choose a plain text (.txt) file.",
  );
  const many = Array.from(
    { length: QUESTION_MAX + 1 },
    (_, i) => `Q${i + 1} x`,
  ).join("\n");
  assert.equal(
    validateScript(many, many.length).error,
    "This script has 9 questions. Upload at most 8 at a time.",
  );
  assert.equal(
    validateScript("Q1\nQ2", 6).error,
    "Write an answer under at least one question.",
  );
  assert.equal(validateScript("Q1 a\nQ2", 7).questions?.length, 2);
});

test("blank answers are not graded and progress counts only gradable ones", () => {
  const results = startResults(splitScript("Q1 a\nQ2\nQ3 c"));
  assert.deepEqual(
    results.map(({ state }) => state),
    ["pending", "blank", "pending"],
  );
  assert.equal(
    progressText(results, { step: "grading", index: 0, state: "queued" }),
    "Waiting to grade question 1 of 2…",
  );
  assert.equal(
    progressText(results, { step: "grading", index: 2, state: "running" }),
    "Grading question 2 of 2…",
  );
  assert.equal(
    progressText(results, { step: "pdf" }),
    "Waiting to render the annotated PDF…",
  );
  assert.equal(
    progressText(results, { step: "pdf", status: "running" }),
    "Rendering the annotated PDF…",
  );
  const first = progressPercent(results, {
    step: "grading",
    index: 0,
    state: "running",
  });
  results[0] = { ...results[0], state: "graded" };
  const values = [
    0,
    first,
    progressPercent(results, { step: "grading", index: 2, state: "queued" }),
    progressPercent(results, { step: "grading", index: 2, state: "running" }),
    progressPercent(results, { step: "pdf" }),
    progressPercent(results, { step: "pdf", status: "running" }),
  ];
  assert.deepEqual(
    values,
    [...values].sort((a, b) => a - b),
  );
  assert.ok(values.every((value) => value < 100));
  assert.equal(
    gradedText(results),
    "Graded 2 of 2 questions. 1 question not answered.",
  );
  assert.equal(
    gradedText(startResults([{ label: "Answer", answer: "x" }])),
    "Graded 1 of 1 question.",
  );
});

test("failures name the question and each retry uses a new contract key", () => {
  assert.equal(
    failureText({
      label: "Question 2",
      answer: "x",
      state: "failed",
      error: "The grading service did not respond. Select Retry.",
    }),
    "Question 2 could not be graded. The grading service did not respond. Select Retry.",
  );
  const header = openapi.paths["/v1/evaluations"].post.parameters.find(
    (p: { name: string }) => p.name === "idempotency-key",
  );
  const pattern = new RegExp(header.schema.pattern);
  const run = "0b7c8c8e-3c55-4f69-9d6e-1f0c5e4f2a10";
  const keys = [
    gradingKey(run, 0, 0),
    gradingKey(run, 0, 1),
    gradingKey(run, 1, 0),
    gradingKey(run, 7, 99),
  ];
  assert.equal(new Set(keys).size, keys.length);
  for (const key of keys) assert.match(key, pattern);
});

test("the annotated PDF escapes text and keeps each annotation with its answer", () => {
  assert.equal(
    evaluationHtml([
      { label: "Answer", answer: "Force = 6", feedback: "Units" },
    ]),
    '<h2>Submitted answer</h2><pre style="white-space:pre-wrap;overflow-wrap:anywhere">Force = 6</pre><h3>Tutor annotation</h3><pre style="white-space:pre-wrap;overflow-wrap:anywhere">Units</pre>',
  );
  const html = evaluationHtml([
    { label: "Question 1", answer: "x < 3 & <b>", feedback: "<img src=x>" },
    { label: "Question 2", answer: "" },
  ]);
  assert.match(html, /x &lt; 3 &amp; &lt;b&gt;/);
  assert.match(html, /&lt;img src=x&gt;/);
  assert.doesNotMatch(html, /<img|<b>/);
  assert.match(html, /<h2>Question 2<\/h2><p>Not answered\.<\/p>$/);
});

test("every result state pairs its label with its own glyph", () => {
  const states = Object.keys(STATE_TEXT);
  assert.deepEqual(Object.keys(STATE_GLYPH).sort(), states.sort());
  assert.equal(STATE_GLYPH.graded, "✓");
  assert.equal(STATE_GLYPH.failed, "✗");
  // Finished states are told apart by shape as well as colour.
  const finished = (["graded", "failed", "blank"] as const).map(
    (state) => STATE_GLYPH[state],
  );
  assert.equal(new Set(finished).size, finished.length);
});

test("the grading screen uses design tokens only, with no ad-hoc colours", () => {
  for (const file of [
    "app/evaluate/page.tsx",
    "components/EvaluationResult.tsx",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, file);
    assert.doesNotMatch(source, /(?:bg|text|border)-\[/, file);
    // Grading colours use their web stand-ins (docs/design-system-usage.md).
    assert.doesNotMatch(source, /grade-|--grade/, file);
  }
});
