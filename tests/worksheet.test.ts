import test from "node:test";
import assert from "node:assert/strict";
import { worksheetHtml } from "../lib/worksheet";

test("worksheet export escapes model and student text, keeping answer numbers", () => {
  const html = worksheetHtml({
    topic: "A & B",
    questions: [{ prompt: "x < 3" }, { prompt: "<img>", answer: "x > 1" }],
  });
  assert.equal(
    html,
    "<h1>A &amp; B</h1><p>1. x &lt; 3</p><p>2. &lt;img&gt;</p><h2>Answer key</h2><p>2. x &gt; 1</p>",
  );
  assert.doesNotMatch(
    worksheetHtml({
      topic: "Kinematics",
      questions: [{ prompt: "Define velocity" }],
    }),
    /Answer key/,
  );
});
