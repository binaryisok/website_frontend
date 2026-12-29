import test from "node:test";
import assert from "node:assert/strict";
import {
  TOPIC_MAX,
  decodePdf,
  pdfKey,
  progressPercent,
  progressText,
  validateRequest,
  worksheetHtml,
} from "../lib/worksheet";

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

test("request validation names each field and matches the job contract", () => {
  assert.deepEqual(validateRequest("  Optics ", "2"), {
    request: { topic: "Optics", count: 2 },
    errors: {},
  });
  assert.deepEqual(validateRequest("   ", "0").errors, {
    topic: "Enter a topic, for example optics.",
    count: "Enter a whole number from 1 to 50.",
  });
  assert.equal(
    validateRequest("x".repeat(TOPIC_MAX + 1), "5").errors.topic,
    "Shorten the topic to 160 characters or fewer.",
  );
  assert.equal(
    validateRequest(" " + "x".repeat(TOPIC_MAX), "5").errors.topic,
    undefined,
  );
  for (const count of ["", "51", "-1", "2.5", "1e1", "abc"])
    assert.ok(validateRequest("Optics", count).errors.count, count);
  for (const count of ["1", "50"])
    assert.equal(
      validateRequest("Optics", count).request?.count,
      Number(count),
    );
});

test("progress names the step and job status and never reads as complete", () => {
  assert.equal(
    progressText("questions"),
    "Step 1 of 2: Waiting to write your questions…",
  );
  assert.equal(
    progressText("questions", "running"),
    "Step 1 of 2: Writing your questions…",
  );
  assert.equal(
    progressText("pdf", "queued"),
    "Step 2 of 2: Waiting to render the PDF…",
  );
  assert.equal(
    progressText("pdf", "running"),
    "Step 2 of 2: Rendering the PDF…",
  );
  const values = [
    progressPercent("questions"),
    progressPercent("questions", "running"),
    progressPercent("pdf", "queued"),
    progressPercent("pdf", "running"),
  ];
  assert.deepEqual(
    values,
    [...values].sort((a, b) => a - b),
  );
  assert.ok(values.every((value) => value > 0 && value < 100));
});

test("each PDF retry uses a new idempotency key within the contract pattern", () => {
  const id = "0b7c8c8e-3c55-4f69-9d6e-1f0c5e4f2a10";
  const keys = [0, 1, 2].map((attempt) => pdfKey(id, attempt));
  assert.equal(keys[0], "worksheet-" + id);
  assert.equal(new Set(keys).size, 3);
  for (const key of keys) assert.match(key, /^[A-Za-z0-9._:-]{1,128}$/);
});

test("download decoding rejects data that is not a PDF", () => {
  const pdf = Buffer.from("%PDF-1.7\n%%EOF").toString("base64");
  assert.equal(Buffer.from(decodePdf(pdf)).toString(), "%PDF-1.7\n%%EOF");
  assert.throws(() => decodePdf(""), /not base64/);
  assert.throws(() => decodePdf("not base64!"), /not base64/);
  assert.throws(
    () => decodePdf(Buffer.from("<html>error</html>").toString("base64")),
    /not a PDF/,
  );
});
