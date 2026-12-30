import Link from "next/link";
import type { Ref } from "react";
import {
  STATE_GLYPH,
  STATE_TEXT,
  type QuestionResult,
} from "../lib/evaluation";

// One graded question, laid out after the Stitch screen 07-evaluation-review
// (J6-07): a question chip and status in the header, the submitted answer as
// the page, then a Feedback card from the AI grader and Ask tutor about this.
// The backend returns one feedback string per question, so the rubric rows,
// pins, scan overlay and Request re-check from the design are left out.
const TONE: Partial<Record<QuestionResult["state"], string>> = {
  graded: "text-success",
  failed: "text-error",
};

export function EvaluationResult({
  result,
  index,
  busy,
  retryRef,
  onRetry,
}: {
  result: QuestionResult;
  index: number;
  busy: boolean;
  retryRef: Ref<HTMLButtonElement>;
  onRetry: () => void;
}) {
  const heading = `result-${index}`;
  return (
    <li
      aria-labelledby={heading}
      aria-busy={result.state === "queued" || result.state === "running"}
      data-state={result.state}
      className="panel space-y-4 break-words"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={heading} className="chip m-0 text-label text-text">
          {result.label}
        </h3>
        <span className={"chip " + (TONE[result.state] ?? "")}>
          <span aria-hidden="true">{STATE_GLYPH[result.state]}</span>
          {STATE_TEXT[result.state]}
        </span>
      </div>
      <div className="space-y-2">
        <p className="m-0 text-label-sm text-text-2">Your answer</p>
        <p className="m-0 whitespace-pre-wrap rounded-md border border-border-strong bg-bg p-4 text-reading text-text">
          {result.answer || "No answer written."}
        </p>
      </div>
      {result.feedback && (
        <section aria-labelledby={`feedback-${index}`} className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 id={`feedback-${index}`} className="m-0 text-title">
              Feedback
            </h4>
            <span className="text-label-sm text-text-2">AI grader</span>
          </div>
          <p className="m-0 whitespace-pre-wrap rounded-md border border-border-strong bg-surface-2 p-4 text-reading text-text">
            {result.feedback}
          </p>
          <Link
            href="/tutor"
            aria-describedby={heading}
            className="flex min-h-12 w-full items-center justify-center rounded-md bg-primary px-4 text-label text-on-primary no-underline hover:underline"
          >
            Ask tutor about this
          </Link>
        </section>
      )}
      {result.state === "failed" && (
        <>
          <p className="text-body-sm text-error">{result.error}</p>
          <button
            ref={retryRef}
            type="button"
            disabled={busy}
            aria-describedby={heading}
            onClick={onRetry}
          >
            Retry grading
          </button>
        </>
      )}
    </li>
  );
}
