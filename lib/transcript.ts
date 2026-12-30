// Tutor transcript export. Markdown is built in the browser; the PDF is
// rendered by POST /v1/pdfs from the markup built here.
import type { Turn } from "./socket/state";

export type TranscriptTurn = Pick<Turn, "question" | "answer" | "status">;

// POST /v1/pdfs accepts at most this many bytes of markup.
export const PDF_HTML_MAX = 32768;
// The tutor keeps at most 50 turns (lib/socket/state.ts).
export const TURN_MAX = 50;
const QUESTION_MAX = 4000;
const ANSWER_MAX = 32768;
const STATUSES: TranscriptTurn["status"][] = [
  "writing",
  "complete",
  "stopped",
  "failed",
];

export const OMITTED_NOTE =
  "Earlier questions were left out so the transcript fits one PDF.";

// The note shown after an answer that did not finish. An answer still being
// written is exported as far as it got.
function note(status: TranscriptTurn["status"]) {
  if (status === "stopped") return "Stopped";
  if (status === "failed") return "Not finished";
  if (status === "writing") return "Still being written";
  return "";
}

export function exportable(turns: TranscriptTurn[]) {
  return turns.filter((turn) => turn.question.trim() || turn.answer.trim());
}

// Turns sent from the browser to the server action are checked before use.
export function validTurns(value: unknown): TranscriptTurn[] | null {
  if (!Array.isArray(value) || !value.length || value.length > TURN_MAX)
    return null;
  const turns: TranscriptTurn[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") return null;
    const { question, answer, status } = item as Record<string, unknown>;
    if (
      typeof question !== "string" ||
      typeof answer !== "string" ||
      question.length > QUESTION_MAX ||
      answer.length > ANSWER_MAX ||
      !STATUSES.includes(status as TranscriptTurn["status"])
    )
      return null;
    turns.push({ question, answer, status: status as Turn["status"] });
  }
  return exportable(turns).length ? turns : null;
}

export function transcriptDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function transcriptFilename(date: Date, extension: "md" | "pdf") {
  return `tutor-transcript-${transcriptDate(date)}.${extension}`;
}

// Text that would otherwise start a Markdown heading, list, quote or fence
// stays plain in the question. The answer keeps its own Markdown and math.
function quote(text: string) {
  return text
    .trim()
    .split(/\r?\n/)
    .map(
      (line) =>
        "> " +
        line.replace(/^([#>*+\-`|])/, "\\$1").replace(/^(\d+)([.)])/, "$1\\$2"),
    )
    .join("\n");
}

export function transcriptMarkdown(turns: TranscriptTurn[], date: Date) {
  const parts = [`# Tutor transcript`, `Exported ${transcriptDate(date)}`];
  exportable(turns).forEach((turn, i) => {
    parts.push(`## Question ${i + 1}`, quote(turn.question) || "> (no text)");
    parts.push(turn.answer.trim() || "_No answer._");
    const status = note(turn.status);
    if (status) parts.push(`_${status}_`);
  });
  return parts.join("\n\n") + "\n";
}

function escapeText(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
function block(text: string) {
  return `<pre style="white-space:pre-wrap;overflow-wrap:anywhere;font-family:inherit">${escapeText(text)}</pre>`;
}

function turnHtml(turn: TranscriptTurn, number: number) {
  const status = note(turn.status);
  return (
    `<h2>Question ${number}</h2>` +
    block(turn.question.trim() || "(no text)") +
    "<h3>Tutor</h3>" +
    (turn.answer.trim() ? block(turn.answer.trim()) : "<p>No answer.</p>") +
    (status ? `<p><em>${status}</em></p>` : "")
  );
}

function bytes(text: string) {
  return new TextEncoder().encode(text).length;
}

// Markup for POST /v1/pdfs. The oldest turns are left out, with a note, until
// the markup fits the contract limit. `html` is undefined when even the
// latest turn does not fit.
export function transcriptHtml(turns: TranscriptTurn[], date: Date) {
  const kept = exportable(turns);
  const head = `<h1>Tutor transcript</h1><p>Exported ${transcriptDate(date)}</p>`;
  const bodies = kept.map((turn, i) => turnHtml(turn, i + 1));
  for (let start = 0; start < bodies.length; start++) {
    const html =
      head +
      (start ? `<p><em>${OMITTED_NOTE}</em></p>` : "") +
      bodies.slice(start).join("");
    if (bytes(html) <= PDF_HTML_MAX) return { html, omitted: start };
  }
  return { html: undefined, omitted: kept.length };
}
