"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { checkSession } from "../auth/actions";
import { annotate, grade, progress } from "./actions";
import { decodePdf } from "../../lib/worksheet";
import {
  GRADING_ERROR,
  LIMIT_ERROR,
  QUESTION_MAX,
  SCRIPT_MAX_BYTES,
  STATE_TEXT,
  failureText,
  gradedText,
  gradingKey,
  progressPercent,
  progressText,
  startResults,
  validateScript,
  type QuestionResult,
  type Stage,
} from "../../lib/evaluation";

const PDF_ERROR =
  "PDF export failed. Your results are still shown below. Select Retry PDF to try again.";

export default function Evaluate() {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [results, setResults] = useState<QuestionResult[]>([]);
  const [stage, setStage] = useState<Stage>();
  const [pdfFailed, setPdfFailed] = useState(false);
  const [url, setUrl] = useState("");
  const mounted = useRef(false);
  const list = useRef<QuestionResult[]>([]);
  const run = useRef("");
  const attempts = useRef<number[]>([]);
  const jobs = useRef<(string | undefined)[]>([]);
  const pdfJob = useRef<string>(undefined);
  const input = useRef<HTMLInputElement>(null);
  const retryButton = useRef<HTMLButtonElement>(null);
  const download = useRef<HTMLAnchorElement>(null);
  const failed = results.findIndex(({ state }) => state === "failed");
  useEffect(() => {
    mounted.current = true;
    checkSession().then((user) =>
      user ? setReady(true) : setMessage("Study service unavailable."),
    );
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (url) download.current?.focus();
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);
  useEffect(() => {
    if (failed >= 0 || pdfFailed) retryButton.current?.focus();
  }, [failed, pdfFailed]);

  function update(index: number, patch: Partial<QuestionResult>) {
    list.current = list.current.map((result, i) =>
      i === index ? { ...result, ...patch } : result,
    );
    if (mounted.current) setResults(list.current);
  }
  function show(next: Stage) {
    if (!mounted.current) return;
    setStage(next);
    setMessage(progressText(list.current, next));
  }
  async function poll<T>(read: () => Promise<T | undefined>) {
    for (let i = 0; i < 180 && mounted.current; i++) {
      const value = await read();
      if (value !== undefined) return value;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    throw Error(GRADING_ERROR);
  }
  async function gradeOne(index: number) {
    show({ step: "grading", index, state: "queued" });
    update(index, { state: "queued", error: undefined });
    // A failed poll can leave the job running. Resume it, because the
    // backend refuses a second evaluation while one is queued or running.
    let id = jobs.current[index];
    if (id && (await progress("evaluation", id))?.status === "failed")
      id = undefined;
    if (!id) {
      const job = await grade(
        list.current[index].answer,
        gradingKey(run.current, index, attempts.current[index]),
      );
      if ("error" in job)
        throw Error(job.error === "limit" ? LIMIT_ERROR : GRADING_ERROR);
      id = job.id;
    }
    jobs.current[index] = id;
    const feedback = await poll(async () => {
      const job = await progress("evaluation", id);
      if (!job || job.status === "failed") {
        if (job) jobs.current[index] = undefined;
        throw Error(GRADING_ERROR);
      }
      if (job.result && "feedback" in job.result) return job.result.feedback;
      const state = job.status === "running" ? "running" : "queued";
      update(index, { state });
      show({ step: "grading", index, state });
    });
    update(index, { state: "graded", feedback });
  }
  async function exportPdf() {
    setPdfFailed(false);
    show({ step: "pdf" });
    try {
      let id = pdfJob.current;
      if (id && (await progress("pdf", id))?.status === "failed")
        id = undefined;
      if (!id) {
        const job = await annotate(
          list.current.map(({ label, answer, feedback }) => ({
            label,
            answer,
            feedback,
          })),
        );
        if ("error" in job) throw Error();
        id = job.id;
      }
      pdfJob.current = id;
      const base64 = await poll(async () => {
        const job = await progress("pdf", id);
        if (!job || job.status === "failed") throw Error();
        if (job.result && "pdf_base64" in job.result)
          return job.result.pdf_base64;
        show({
          step: "pdf",
          status: job.status === "running" ? "running" : "queued",
        });
      });
      if (!mounted.current) return;
      const bytes = decodePdf(base64);
      setUrl(
        URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })),
      );
      setPdfFailed(false);
      setMessage(gradedText(list.current) + " Annotated PDF ready.");
    } catch {
      if (!mounted.current) return;
      setPdfFailed(true);
      setMessage(gradedText(list.current) + " " + PDF_ERROR);
    } finally {
      if (mounted.current) setStage(undefined);
    }
  }
  // Grade the remaining questions in order, stopping at the first failure.
  async function continueGrading() {
    setBusy(true);
    for (let index = 0; index < list.current.length; index++) {
      const { state } = list.current[index];
      if (state !== "pending" && state !== "failed") continue;
      try {
        await gradeOne(index);
      } catch (error) {
        attempts.current[index]++;
        update(index, {
          state: "failed",
          // Network failures carry browser text, so show only known causes.
          error:
            error instanceof Error && error.message === LIMIT_ERROR
              ? LIMIT_ERROR
              : GRADING_ERROR,
        });
        if (mounted.current) {
          setStage(undefined);
          setMessage(failureText(list.current[index]));
          setBusy(false);
        }
        return;
      }
      if (!mounted.current) return;
    }
    await exportPdf();
    setBusy(false);
  }
  async function start(file: File | null) {
    const text = file ? await file.text() : "";
    const { questions, error } = validateScript(text, file?.size ?? 0);
    setFieldError(error ?? "");
    if (!questions) {
      setMessage("Fix the answer script to start grading.");
      input.current?.focus();
      return;
    }
    run.current = crypto.randomUUID();
    attempts.current = questions.map(() => 0);
    jobs.current = [];
    pdfJob.current = undefined;
    list.current = startResults(questions);
    setResults(list.current);
    setPdfFailed(false);
    setUrl("");
    await continueGrading();
  }
  async function retryPdf() {
    setBusy(true);
    await exportPdf();
    setBusy(false);
  }
  return (
    <main className="mx-auto max-w-xl space-y-5">
      <Link href="/tutor">Back to tutor</Link>
      <h1>Evaluate an answer</h1>
      <form
        className="panel space-y-4"
        noValidate
        aria-busy={busy}
        onSubmit={(event) => {
          event.preventDefault();
          const file = new FormData(event.currentTarget).get("script");
          void start(file instanceof File && file.name ? file : null);
        }}
      >
        <label className="block">
          Answer script (.txt, up to {SCRIPT_MAX_BYTES} bytes)
          <input
            ref={input}
            className="block"
            required
            type="file"
            name="script"
            accept=".txt,text/plain"
            aria-invalid={Boolean(fieldError)}
            aria-describedby={fieldError ? "script-error" : "script-hint"}
          />
        </label>
        {fieldError ? (
          <p id="script-error" className="text-body-sm text-error">
            {fieldError}
          </p>
        ) : (
          <p id="script-hint" className="text-body-sm text-text-2">
            Start each answer on a new line with Q1, Q2 and so on, up to{" "}
            {QUESTION_MAX} questions.
          </p>
        )}
        <button disabled={!ready || busy}>Evaluate</button>
      </form>
      <p role="status">{message}</p>
      {stage && (
        <div
          role="progressbar"
          aria-label="Grading progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPercent(results, stage)}
          aria-valuetext={progressText(results, stage)}
          className="h-1 rounded-full bg-surface-3"
        >
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: progressPercent(results, stage) + "%" }}
          />
        </div>
      )}
      {pdfFailed && (
        <button
          ref={retryButton}
          type="button"
          disabled={busy}
          onClick={() => void retryPdf()}
        >
          Retry PDF
        </button>
      )}
      {url && (
        <a ref={download} className="chip" download="annotated.pdf" href={url}>
          Download annotated PDF
        </a>
      )}
      {results.length > 0 && (
        <section aria-labelledby="results-heading" className="space-y-3">
          <h2 id="results-heading">Results</h2>
          <ol className="space-y-3">
            {results.map((result, i) => (
              <li
                key={i}
                aria-labelledby={`result-${i}`}
                aria-busy={
                  result.state === "queued" || result.state === "running"
                }
                data-state={result.state}
                className="panel space-y-2 break-words"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 id={`result-${i}`}>{result.label}</h3>
                  <span
                    className={
                      "chip " +
                      (result.state === "graded"
                        ? "text-success"
                        : result.state === "failed"
                          ? "text-error"
                          : "")
                    }
                  >
                    {STATE_TEXT[result.state]}
                  </span>
                </div>
                <p className="whitespace-pre-wrap text-body-sm text-text-2">
                  {result.answer || "No answer written."}
                </p>
                {result.feedback && (
                  <div>
                    <h4 className="text-label">Tutor annotation</h4>
                    <p className="whitespace-pre-wrap">{result.feedback}</p>
                  </div>
                )}
                {result.state === "failed" && (
                  <>
                    <p className="text-body-sm text-error">{result.error}</p>
                    <button
                      ref={retryButton}
                      type="button"
                      disabled={busy}
                      aria-describedby={`result-${i}`}
                      onClick={() => void continueGrading()}
                    >
                      Retry grading
                    </button>
                  </>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}
