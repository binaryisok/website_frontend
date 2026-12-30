import type { paths } from "./api/schema";
import type { Patch } from "./optimistic";

type Job =
  paths["/v1/jobs/{id}"]["get"]["responses"][200]["content"]["application/vnd.study.worksheet+json"];
export type Worksheet = NonNullable<Job["result"]>;

function escapeText(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function worksheetHtml({ topic, questions }: Worksheet) {
  const prompts = questions
    .map(({ prompt }, i) => `<p>${i + 1}. ${escapeText(prompt)}</p>`)
    .join("");
  const key = questions
    .map(({ answer }, i) =>
      answer ? `<p>${i + 1}. ${escapeText(answer)}</p>` : "",
    )
    .join("");
  return `<h1>${escapeText(topic)}</h1>${prompts}${key ? "<h2>Answer key</h2>" + key : ""}`;
}

// Limits from POST /v1/jobs: topic needs a non-space character and at most
// 160 characters once trimmed; question_count is an integer from 1 to 50.
export const TOPIC_MAX = 160;
export const COUNT_MIN = 1;
export const COUNT_MAX = 50;

export type RequestErrors = { topic?: string; count?: string };
export type Request = { topic: string; count: number };

export function validateRequest(
  topic: string,
  count: string,
): { request?: Request; errors: RequestErrors } {
  const errors: RequestErrors = {};
  const trimmed = topic.trim();
  if (!trimmed) errors.topic = "Enter a topic, for example optics.";
  else if (trimmed.length > TOPIC_MAX)
    errors.topic = `Shorten the topic to ${TOPIC_MAX} characters or fewer.`;
  const number = /^\s*\d+\s*$/.test(count) ? Number(count) : NaN;
  if (!Number.isInteger(number) || number < COUNT_MIN || number > COUNT_MAX)
    errors.count = `Enter a whole number from ${COUNT_MIN} to ${COUNT_MAX}.`;
  return errors.topic || errors.count
    ? { errors }
    : { request: { topic: trimmed, count: number }, errors };
}

export type JobStatus = "queued" | "running" | "succeeded" | "failed";
export type Step = "questions" | "pdf";

// Two steps: the worksheet job writes questions, then a PDF job renders them.
export function progressText(step: Step, status?: JobStatus) {
  const waiting = status === undefined || status === "queued";
  return step === "questions"
    ? waiting
      ? "Step 1 of 2: Waiting to write your questions…"
      : "Step 1 of 2: Writing your questions…"
    : waiting
      ? "Step 2 of 2: Waiting to render the PDF…"
      : "Step 2 of 2: Rendering the PDF…";
}

// Each retry needs a fresh key, because the same key replays the failed job.
export function pdfKey(worksheetId: string, attempt: number) {
  return attempt
    ? `worksheet-${worksheetId}-${attempt}`
    : `worksheet-${worksheetId}`;
}

// Throws when the rendered file is not a decodable PDF.
export function decodePdf(base64: string) {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length % 4)
    throw Error("PDF data is not base64");
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  if (String.fromCharCode(...bytes.subarray(0, 5)) !== "%PDF-")
    throw Error("Rendered file is not a PDF");
  return bytes;
}

// Fill for the progress bar. The jobs report status only, so each step has a
// waiting and a working value and the bar never claims to be complete.
export function progressPercent(step: Step, status?: JobStatus) {
  const waiting = status === undefined || status === "queued";
  if (step === "questions") return waiting ? 10 : 30;
  return waiting ? 60 : 80;
}

// Blank lines in a generated prompt separate its paragraphs.
export function promptParagraphs(prompt: string) {
  return prompt
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);
}

// A PDF status read can fail in transit (a dropped connection or a non-2xx
// response) while the job keeps rendering. Retry those reads with backoff
// before asking the student to select Retry PDF.
export const READ_RETRIES = 3;

export function retryDelay(failure: number) {
  return 1000 * 2 ** (failure - 1);
}

export function retryText(failure: number) {
  return `Step 2 of 2: Connection interrupted. Trying again (${failure} of ${READ_RETRIES})…`;
}

export async function withRetries<T>(
  read: () => Promise<T>,
  onRetry: (failure: number) => void,
  wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
): Promise<T> {
  for (let failure = 0; ; failure++) {
    try {
      return await read();
    } catch (error) {
      if (failure >= READ_RETRIES) throw error;
      onRetry(failure + 1);
      await wait(retryDelay(failure + 1));
    }
  }
}

// What the page shows for the current worksheet, kept in an optimistic store
// (lib/optimistic.ts). `attempt` and `pdfJob` belong to the shown worksheet,
// so a rolled-back request restores them with it.
export type SheetState = {
  sheet?: Worksheet;
  sheetId: string;
  url: string;
  pdfFailed: boolean;
  attempt: number;
  pdfJob?: string;
};
export const NO_SHEET: SheetState = {
  sheetId: "",
  url: "",
  pdfFailed: false,
  attempt: 0,
};

// A new request clears the shown worksheet at once. If the request fails,
// rolling back brings the previous worksheet, its PDF and Retry PDF back.
export const requested: Patch<SheetState> = () => NO_SHEET;
export function received(sheet: Worksheet, sheetId: string): Patch<SheetState> {
  return () => ({ ...NO_SHEET, sheet, sheetId });
}
// Retry PDF disappears as soon as it is selected and returns on failure.
export const exporting: Patch<SheetState> = (state) => ({
  ...state,
  pdfFailed: false,
});
export function exported(url: string): Patch<SheetState> {
  return (state) => ({ ...state, url, pdfFailed: false });
}
// Each retry needs a fresh PDF key, so a failure moves to the next attempt.
export const exportFailed: Patch<SheetState> = (state) => ({
  ...state,
  pdfFailed: true,
  attempt: state.attempt + 1,
});
export function pdfJobFor(pdfJob: string | undefined): Patch<SheetState> {
  return (state) => ({ ...state, pdfJob });
}

export const PREVIOUS_KEPT = "Your previous worksheet is still shown below.";
