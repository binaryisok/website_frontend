import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { Answer } from "../components/Answer";
import { WorksheetSheet } from "../components/WorksheetSheet";
import {
  READ_RETRIES,
  TOPIC_MAX,
  decodePdf,
  pdfKey,
  progressPercent,
  progressText,
  promptParagraphs,
  retryDelay,
  retryText,
  validateRequest,
  withRetries,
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

test("prompts split into paragraphs at blank lines only", () => {
  assert.deepEqual(promptParagraphs("One line"), ["One line"]);
  assert.deepEqual(promptParagraphs("  First\nstill first\n\n  \n Second "), [
    "First\nstill first",
    "Second",
  ]);
  assert.deepEqual(promptParagraphs(" \n\n "), []);
});

test("PDF status reads retry with backoff, then give up", async () => {
  const waits: number[] = [];
  const retries: number[] = [];
  const wait = async (ms: number) => void waits.push(ms);
  let calls = 0;
  const flaky = async () => {
    if (++calls < 3) throw Error("dropped");
    return "job";
  };
  assert.equal(await withRetries(flaky, (n) => retries.push(n), wait), "job");
  assert.deepEqual(retries, [1, 2]);
  assert.deepEqual(waits, [1000, 2000]);

  calls = 0;
  retries.length = waits.length = 0;
  const down = async () => {
    calls++;
    throw Error("down");
  };
  await assert.rejects(
    withRetries(down, (n) => retries.push(n), wait),
    /down/,
  );
  assert.equal(calls, 1 + READ_RETRIES);
  assert.deepEqual(retries, [1, 2, 3]);
  assert.deepEqual(waits, [1000, 2000, 4000]);
  assert.equal(retryDelay(1), 1000);
  assert.equal(
    retryText(2),
    "Step 2 of 2: Connection interrupted. Trying again (2 of 3)…",
  );
});

test("a retry callback that throws stops further reads", async () => {
  let calls = 0;
  await assert.rejects(
    withRetries(
      async () => {
        calls++;
        throw Error("dropped");
      },
      () => {
        throw Error("Left the page");
      },
      async () => {},
    ),
    /Left the page/,
  );
  assert.equal(calls, 1);
});

type Node = { type: unknown; props: Record<string, unknown>; kids: Node[] };
function tree(node: ReactNode): Node[] {
  if (Array.isArray(node)) return node.flatMap(tree);
  if (typeof node === "string" || typeof node === "number")
    return [{ type: "#text", props: { text: String(node) }, kids: [] }];
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<Record<string, unknown>>;
  if (typeof element.type === "function")
    return tree((element.type as (p: object) => ReactNode)(element.props));
  return [
    {
      type: element.type,
      props: element.props,
      kids: tree(element.props.children as ReactNode),
    },
  ];
}
const all = (nodes: Node[]): Node[] =>
  nodes.flatMap((n) => [n, ...all(n.kids)]);
// Text content, with each typeset Answer standing in for its source text.
const text = (n: Node): string =>
  n.type === "#text"
    ? String(n.props.text)
    : n.type === Answer
      ? String(n.props.text)
      : n.kids.map(text).join("");

test("each question renders as its own numbered card with formulas", () => {
  const nodes = all(
    tree(
      WorksheetSheet({
        sheet: {
          topic: "Optics",
          questions: [
            {
              prompt:
                "Find $f$.\n\nUse $\\frac{1}{v}-\\frac{1}{u}=\\frac{1}{f}$.",
            },
            { prompt: "Define power.", answer: "$P = 1/f$" },
          ],
        },
      }),
    ),
  );
  const cards = nodes.filter((n) => n.type === "article");
  assert.equal(cards.length, 2);
  const [first, second] = cards.map((card) => all([card]));
  assert.equal(first[0].props["aria-labelledby"], "question-1");
  assert.equal(text(first.find((n) => n.type === "h3")!), "Question 1");
  assert.deepEqual(first.filter((n) => n.type === "p").map(text), [
    "Find $f$.",
    "Use $\\frac{1}{v}-\\frac{1}{u}=\\frac{1}{f}$.",
  ]);
  assert.ok(first.filter((n) => n.type === Answer).length >= 2);
  assert.equal(first.filter((n) => n.type === "details").length, 0);
  assert.equal(
    text(second.find((n) => n.type === "summary")!),
    "Show answer to question 2",
  );
  assert.equal(text(nodes.find((n) => n.type === "h2")!), "Optics");
  assert.equal(text(nodes.find((n) => n.type === "p")!), "2 questions");
  const key = nodes.find(
    (n) => n.type === "section" && n.props["aria-labelledby"] === "answer-key",
  )!;
  assert.match(String(key.props.className), /\bhidden\b/);
  assert.deepEqual(
    all([key])
      .filter((n) => n.type === "li")
      .map(text),
    ["2. $P = 1/f$"],
  );
});

test("a worksheet without answers has no answer key", () => {
  const nodes = all(
    tree(
      WorksheetSheet({
        sheet: { topic: "Kinematics", questions: [{ prompt: "Define v." }] },
      }),
    ),
  );
  assert.equal(
    nodes.some((n) => n.props["aria-labelledby"] === "answer-key"),
    false,
  );
  assert.equal(text(nodes.find((n) => n.type === "p")!), "1 question");
});

test("the worksheet print stylesheet keeps only the sheet, in system colours", () => {
  const css = readFileSync("app/globals.css", "utf8");
  const print = css.slice(css.indexOf("@media print"));
  assert.match(print, /main\.worksheet > :not\(\.sheet\)\s*{\s*display: none/);
  assert.match(print, /\.sheet details\s*{\s*display: none/);
  assert.match(
    print,
    /\.sheet \.key\s*{\s*display: block;\s*break-before: page/,
  );
  assert.match(print, /\.question\s*{\s*break-inside: avoid/);
  assert.doesNotMatch(print, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
});

// Relative modules a file loads at runtime, through imports and re-exports.
// `import type` and `export type` are erased, so they are skipped.
function runtimeImports(file: string): string[] {
  const source = readFileSync(file, "utf8");
  const specifiers = source.matchAll(
    /^(?:import|export) (?!type )[^;]*?from "(\.[^"]+)"/gms,
  );
  return [...specifiers].map(([, path]) => {
    const base = join(dirname(file), path);
    for (const ext of [".ts", ".tsx", "/index.ts"])
      try {
        readFileSync(base + ext);
        return base + ext;
      } catch {}
    throw Error(`${file}: cannot resolve ${path}`);
  });
}

test("the worksheet client bundle does not load the evaluation module", () => {
  const seen = new Set<string>();
  const queue = ["app/worksheet/page.tsx"];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    // Server actions reach the client as references, not as code.
    if (/^"use server";/.test(readFileSync(file, "utf8"))) continue;
    queue.push(...runtimeImports(file));
  }
  // The page shows errors through lib/errors, which once imported
  // LIMIT_ERROR from lib/evaluation and so shipped the grading code.
  assert.ok(seen.has("lib/errors.ts"));
  assert.ok(!seen.has("lib/evaluation.ts"), [...seen].join(", "));
});
