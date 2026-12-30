// Answer-script grading. POST /v1/evaluations grades one script and returns
// one feedback string, so the page splits a script into questions and grades
// each in its own job. Free accounts may run one evaluation job at a time and
// create ten jobs a minute (src/queue.ts and src/admission.ts at the pinned
// backend revision), so questions are graded one after another and a script
// holds at most QUESTION_MAX questions, leaving room for the PDF and a retry.
import type { Patch } from "./optimistic";

export const SCRIPT_MAX_BYTES = 8000;
export const QUESTION_MAX = 8;

export type Question = { label: string; answer: string };
export type QuestionState =
  "pending" | "queued" | "running" | "graded" | "failed" | "blank";
export type QuestionResult = Question & {
  state: QuestionState;
  feedback?: string;
  error?: string;
};

const named = /^\s*(?:q|question)\s*(\d{1,3})\s*[.):-]?(?:\s+|$)/i;
const numbered = /^\s*(\d{1,3})\s*[.)](?:\s+|$)/;

// Questions start at lines such as "Q1.", "Question 2:" or "3)". When any
// line uses Q or Question, only those lines split, so numbered working steps
// inside an answer stay with it. Text before the first marker joins the first
// question. A script without markers is one answer.
export function splitScript(text: string): Question[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const marker = lines.some((line) => named.test(line)) ? named : numbered;
  const questions: { label: string; lines: string[] }[] = [];
  const preamble: string[] = [];
  for (const line of lines) {
    const match = marker.exec(line);
    if (match)
      questions.push({
        label: "Question " + Number(match[1]),
        lines: [line.slice(match[0].length)],
      });
    else (questions.at(-1)?.lines ?? preamble).push(line);
  }
  if (!questions.length)
    return [{ label: "Answer", answer: preamble.join("\n").trim() }];
  questions[0].lines.unshift(...preamble);
  return questions.map(({ label, lines }) => ({
    label,
    answer: lines.join("\n").trim(),
  }));
}

export function validateScript(
  text: string,
  bytes: number,
): { questions?: Question[]; error?: string } {
  if (!bytes || !text.trim())
    return { error: "Choose a text file that contains your answers." };
  if (bytes > SCRIPT_MAX_BYTES)
    return {
      error: `Choose a text file of ${SCRIPT_MAX_BYTES} bytes or less.`,
    };
  if (text.includes("\0") || text.includes("\uFFFD"))
    return { error: "Choose a plain text (.txt) file." };
  const questions = splitScript(text);
  if (questions.length > QUESTION_MAX)
    return {
      error: `This script has ${questions.length} questions. Upload at most ${QUESTION_MAX} at a time.`,
    };
  if (questions.every(({ answer }) => !answer))
    return { error: "Write an answer under at least one question." };
  return { questions };
}

// A blank answer is shown as not answered and is not sent for grading.
export function startResults(questions: Question[]): QuestionResult[] {
  return questions.map((question) => ({
    ...question,
    state: question.answer ? "pending" : "blank",
  }));
}

// Each attempt needs a fresh key, because the same key replays a failed job.
export function gradingKey(run: string, index: number, attempt: number) {
  return `evaluation-${run}-${index}-${attempt}`;
}

export const STATE_TEXT: Record<QuestionState, string> = {
  pending: "Not graded yet",
  queued: "Waiting to grade",
  running: "Grading",
  graded: "Graded",
  failed: "Not graded",
  blank: "Not answered",
};

// Stitch 07-evaluation-review marks results with a glyph as well as a
// colour (design-system.md, Grading), so the state never relies on hue.
export const STATE_GLYPH: Record<QuestionState, string> = {
  pending: "○",
  queued: "○",
  running: "◔",
  graded: "✓",
  failed: "✗",
  blank: "–",
};

export type Stage =
  | { step: "grading"; index: number; state: "queued" | "running" }
  | { step: "pdf"; status?: "queued" | "running" };

function gradable(results: QuestionResult[]) {
  return results.filter(({ state }) => state !== "blank");
}

export function progressText(results: QuestionResult[], stage: Stage) {
  if (stage.step === "pdf")
    return stage.status === "running"
      ? "Rendering the annotated PDF…"
      : "Waiting to render the annotated PDF…";
  const list = gradable(results);
  const position = list.indexOf(results[stage.index]) + 1;
  const of = `question ${position} of ${list.length}`;
  return stage.state === "running"
    ? `Grading ${of}…`
    : `Waiting to grade ${of}…`;
}

// The jobs report status only, so the bar moves per finished question and
// never claims completion before the PDF arrives.
export function progressPercent(results: QuestionResult[], stage: Stage) {
  if (stage.step === "pdf") return stage.status === "running" ? 95 : 90;
  const list = gradable(results);
  const done = list.filter(({ state }) => state === "graded").length;
  return Math.round(
    ((done + (stage.state === "running" ? 0.5 : 0)) / list.length) * 85,
  );
}

export function failureText(result: QuestionResult) {
  return `${result.label} could not be graded. ${result.error ?? ""}`.trim();
}

export function gradedText(results: QuestionResult[]) {
  const list = gradable(results);
  const blank = results.length - list.length;
  const plural = (n: number) => (n === 1 ? "question" : "questions");
  return (
    `Graded ${list.length} of ${list.length} ${plural(list.length)}.` +
    (blank ? ` ${blank} ${plural(blank)} not answered.` : "")
  );
}

// Defined in lib/errors so pages that only show errors skip this module.
export { LIMIT_ERROR } from "./errors";
export const GRADING_ERROR =
  "The grading service did not respond. Select Retry.";

function escapeText(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
function block(text: string) {
  return `<pre style="white-space:pre-wrap;overflow-wrap:anywhere">${escapeText(text)}</pre>`;
}

// Markup for POST /v1/pdfs: each answer followed by its tutor annotation.
export function evaluationHtml(
  results: Pick<QuestionResult, "label" | "answer" | "feedback">[],
) {
  return results
    .map(
      ({ label, answer, feedback }) =>
        `<h2>${escapeText(label === "Answer" ? "Submitted answer" : label)}</h2>` +
        (answer ? block(answer) : "<p>Not answered.</p>") +
        (feedback ? "<h3>Tutor annotation</h3>" + block(feedback) : ""),
    )
    .join("");
}

// What the page shows for the current script, kept in an optimistic store
// (lib/optimistic.ts).
export type GradingState = { results: QuestionResult[]; pdfFailed: boolean };

export function patchResult(
  index: number,
  patch: Partial<QuestionResult>,
): Patch<GradingState> {
  return (state) => ({
    ...state,
    results: state.results.map((result, i) =>
      i === index ? { ...result, ...patch } : result,
    ),
  });
}
// Grading or Retry grading marks the question as waiting before the backend
// accepts the job. If the request fails, the question rolls back to its
// previous state, error and Retry grading button.
export function queued(index: number) {
  return patchResult(index, { state: "queued", error: undefined });
}
export function failed(index: number, error: string) {
  return patchResult(index, { state: "failed", error });
}
// Retry PDF disappears as soon as it is selected and returns on failure.
export const exporting: Patch<GradingState> = (state) => ({
  ...state,
  pdfFailed: false,
});
export const exportFailed: Patch<GradingState> = (state) => ({
  ...state,
  pdfFailed: true,
});
