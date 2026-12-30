"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { checkSession } from "../auth/actions";
import { annotate, grade, progress } from "./actions";
import { EvaluationResult } from "../../components/EvaluationResult";
import { decodePdf } from "../../lib/worksheet";
import {
  PDF_FAILURE,
  ServiceError,
  UNAVAILABLE,
  shownError,
} from "../../lib/errors";
import {
  GRADING_ERROR,
  QUESTION_MAX,
  SCRIPT_MAX_BYTES,
  exportFailed,
  exporting,
  failed as failedPatch,
  failureText,
  gradedText,
  gradingKey,
  progressPercent,
  patchResult,
  progressText,
  queued,
  startResults,
  validateScript,
  type GradingState,
  type Stage,
} from "../../lib/evaluation";
import { createStore } from "../../lib/optimistic";

const EMPTY: GradingState = { results: [], pdfFailed: false };
const PDF_KEPT =
  "Your results are still shown below. Select Retry PDF to try again.";

export default function Evaluate() {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [{ results, pdfFailed }, setShown] = useState<GradingState>(EMPTY);
  const [stage, setStage] = useState<Stage>();
  const [url, setUrl] = useState("");
  const mounted = useRef(false);
  const [store] = useState(() =>
    createStore<GradingState>(EMPTY, (view) => {
      if (mounted.current) setShown(view);
    }),
  );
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
      user ? setReady(true) : setMessage(UNAVAILABLE),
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

  function list() {
    return store.view().results;
  }
  function show(next: Stage) {
    if (!mounted.current) return;
    setStage(next);
    setMessage(progressText(list(), next));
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
    // Shown as waiting until the backend accepts the job, then confirmed.
    const update = store.apply(queued(index));
    let id = jobs.current[index];
    try {
      // A failed poll can leave the job running. Resume it, because the
      // backend refuses a second evaluation while one is queued or running.
      if (id && (await progress("evaluation", id))?.status === "failed")
        id = undefined;
      if (!id) {
        const job = await grade(
          list()[index].answer,
          gradingKey(run.current, index, attempts.current[index]),
        );
        if ("error" in job) throw new ServiceError(job.error);
        id = job.id;
      }
    } catch (error) {
      store.rollback(update);
      throw error;
    }
    store.commit(update);
    jobs.current[index] = id;
    const feedback = await poll(async () => {
      const job = await progress("evaluation", id);
      if (!job || job.status === "failed") {
        if (job) jobs.current[index] = undefined;
        throw Error(GRADING_ERROR);
      }
      if (job.result && "feedback" in job.result) return job.result.feedback;
      const state = job.status === "running" ? "running" : "queued";
      store.set(patchResult(index, { state }));
      show({ step: "grading", index, state });
    });
    store.set(patchResult(index, { state: "graded", feedback }));
  }
  async function exportPdf() {
    const update = store.apply(exporting);
    show({ step: "pdf" });
    try {
      let id = pdfJob.current;
      if (id && (await progress("pdf", id))?.status === "failed")
        id = undefined;
      if (!id) {
        const job = await annotate(
          list().map(({ label, answer, feedback }) => ({
            label,
            answer,
            feedback,
          })),
        );
        if ("error" in job) throw new ServiceError(job.error);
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
      store.commit(update);
      setUrl(
        URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })),
      );
      setMessage(gradedText(list()) + " Annotated PDF ready.");
    } catch (error) {
      store.rollback(update);
      store.set(exportFailed);
      if (!mounted.current) return;
      setMessage(
        `${gradedText(list())} ${shownError(error, PDF_FAILURE)} ${PDF_KEPT}`,
      );
    } finally {
      if (mounted.current) setStage(undefined);
    }
  }
  // Grade the remaining questions in order, stopping at the first failure.
  async function continueGrading() {
    setBusy(true);
    for (let index = 0; index < list().length; index++) {
      const { state } = list()[index];
      if (state !== "pending" && state !== "failed") continue;
      try {
        await gradeOne(index);
      } catch (error) {
        attempts.current[index]++;
        // Network failures carry browser text, so show only known causes.
        store.set(failedPatch(index, shownError(error, GRADING_ERROR)));
        if (mounted.current) {
          setStage(undefined);
          setMessage(failureText(list()[index]));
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
    store.set(() => ({ results: startResults(questions), pdfFailed: false }));
    setUrl("");
    await continueGrading();
  }
  async function retryPdf() {
    setBusy(true);
    await exportPdf();
    setBusy(false);
  }
  return (
    <main className="evaluation mx-auto max-w-xl space-y-5">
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
        <section
          aria-labelledby="results-heading"
          className="results space-y-3"
        >
          <h2 id="results-heading">Results</h2>
          <ol className="space-y-3">
            {results.map((result, i) => (
              <EvaluationResult
                key={i}
                result={result}
                index={i}
                busy={busy}
                retryRef={retryButton}
                onRetry={() => void continueGrading()}
              />
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}
