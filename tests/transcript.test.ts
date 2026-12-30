import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import Ajv from "ajv/dist/2020";
import addFormats from "ajv-formats";
import spec from "../contracts/openapi.json";
import { PDF_FAILURE, friendlyError } from "../lib/errors";
import {
  OMITTED_NOTE,
  PDF_HTML_MAX,
  TURN_MAX,
  exportable,
  transcriptFilename,
  transcriptHtml,
  transcriptMarkdown,
  validTurns,
  type TranscriptTurn,
} from "../lib/transcript";

const date = new Date("2026-12-30T08:15:00Z");
const turns: TranscriptTurn[] = [
  {
    question: "A ball is thrown up at 20 m/s. How high?",
    answer: "Use $v^2 = u^2 - 2gh$.\n\nAnswer: 20 m.",
    status: "complete",
  },
  { question: "explain momentum", answer: "Momentum is", status: "stopped" },
  { question: "Voice question", answer: "", status: "failed" },
];

const ajv = addFormats(new Ajv({ strict: false }));
const pdfRequest = ajv.compile(
  spec.paths["/v1/pdfs"].post.requestBody.content["application/json"].schema,
);
const keyHeader = spec.paths["/v1/pdfs"].post.parameters.find(
  (p) => p.name === "idempotency-key",
)!;

test("Markdown lists every question with its answer and status", () => {
  assert.equal(
    transcriptMarkdown(turns, date),
    [
      "# Tutor transcript",
      "Exported 2026-12-30",
      "## Question 1",
      "> A ball is thrown up at 20 m/s. How high?",
      "Use $v^2 = u^2 - 2gh$.\n\nAnswer: 20 m.",
      "## Question 2",
      "> explain momentum",
      "Momentum is",
      "_Stopped_",
      "## Question 3",
      "> Voice question",
      "_No answer._",
      "_Not finished_",
    ].join("\n\n") + "\n",
  );
});

test("Markdown keeps question lines from becoming headings or lists", () => {
  const markdown = transcriptMarkdown(
    [
      {
        question: "# not a heading\n1. step\n- item\nplain",
        answer: "ok",
        status: "complete",
      },
    ],
    date,
  );
  assert.match(
    markdown,
    /> \\# not a heading\n> 1\\\. step\n> \\- item\n> plain/,
  );
});

test("empty turns are left out of both formats", () => {
  const blank: TranscriptTurn = {
    question: " ",
    answer: "",
    status: "stopped",
  };
  assert.deepEqual(exportable([blank, turns[0]]), [turns[0]]);
  assert.doesNotMatch(
    transcriptMarkdown([blank, turns[0]], date),
    /Question 2/,
  );
});

test("PDF markup escapes text and matches the /v1/pdfs request schema", () => {
  const { html, omitted } = transcriptHtml(
    [
      ...turns,
      {
        question: "<script>alert(1)</script> & more",
        answer: "a < b",
        status: "complete",
      },
    ],
    date,
  );
  assert.equal(omitted, 0);
  assert.ok(html);
  assert.ok(html.startsWith("<h1>Tutor transcript</h1><p>Exported 2026-12-30"));
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; more/);
  assert.match(html, /a &lt; b/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /<em>Stopped<\/em>/);
  assert.match(html, /<em>Not finished<\/em>/);
  assert.equal(pdfRequest({ html }), true, JSON.stringify(pdfRequest.errors));
  assert.match(randomUUID(), new RegExp(keyHeader.schema.pattern));
});

test("PDF markup drops the oldest turns to fit the contract limit", () => {
  const long = Array.from({ length: TURN_MAX }, (_, i) => ({
    question: "Question text " + i,
    answer: "é".repeat(1000),
    status: "complete" as const,
  }));
  const { html, omitted } = transcriptHtml(long, date);
  assert.ok(html);
  assert.ok(omitted > 0 && omitted < TURN_MAX);
  assert.ok(new TextEncoder().encode(html).length <= PDF_HTML_MAX);
  assert.ok(html.includes(OMITTED_NOTE));
  assert.ok(html.includes("Question text " + (TURN_MAX - 1)));
  assert.ok(!html.includes("Question text 0<"));
  assert.equal(pdfRequest({ html }), true);

  const huge = transcriptHtml(
    [{ question: "q", answer: "x".repeat(PDF_HTML_MAX), status: "complete" }],
    date,
  );
  assert.deepEqual(huge, { html: undefined, omitted: 1 });
});

test("turns from the browser are checked before rendering", () => {
  assert.deepEqual(validTurns(turns), turns);
  assert.deepEqual(validTurns([{ ...turns[0], id: 4, extra: "dropped" }]), [
    turns[0],
  ]);
  for (const bad of [
    undefined,
    "text",
    [],
    [null],
    [{ question: 1, answer: "", status: "complete" }],
    [{ question: "q", answer: "a", status: "done" }],
    [{ question: "q".repeat(4001), answer: "a", status: "complete" }],
    [{ question: " ", answer: "", status: "stopped" }],
    Array.from({ length: TURN_MAX + 1 }, () => turns[0]),
  ])
    assert.equal(validTurns(bad), null, JSON.stringify(bad)?.slice(0, 60));
});

test("file names carry the export date", () => {
  assert.equal(
    transcriptFilename(date, "md"),
    "tutor-transcript-2026-12-30.md",
  );
  assert.equal(
    transcriptFilename(date, "pdf"),
    "tutor-transcript-2026-12-30.pdf",
  );
});

test("transcript PDF failures have friendly messages", () => {
  assert.equal(
    friendlyError("transcript-pdf", { error: { code: "PAYLOAD_TOO_LARGE" } }),
    "This conversation is too long for one PDF. Export Markdown instead.",
  );
  assert.equal(
    friendlyError("transcript-pdf", { response: { status: 429 } }),
    "The PDF limit was reached. Wait a minute, then try again.",
  );
  assert.equal(friendlyError("transcript-pdf"), PDF_FAILURE);
});
