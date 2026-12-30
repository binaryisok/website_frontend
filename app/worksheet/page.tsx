"use client";
import Link from "next/link";
import { StudyNav } from "../../components/StudyNav";
import { WorksheetSheet } from "../../components/WorksheetSheet";
import { useEffect, useState, useRef } from "react";
import { checkSession } from "../auth/actions";
import { progress } from "../evaluate/actions";
import { requestWorksheet, worksheetStatus, renderWorksheet } from "./actions";
import {
  COUNT_MAX,
  COUNT_MIN,
  NO_SHEET,
  PREVIOUS_KEPT,
  TOPIC_MAX,
  decodePdf,
  exportFailed,
  exported,
  exporting,
  pdfJobFor,
  received,
  requested,
  progressPercent,
  progressText,
  retryText,
  validateRequest,
  withRetries,
  type JobStatus,
  type RequestErrors,
  type SheetState,
  type Step,
} from "../../lib/worksheet";
import { createStore } from "../../lib/optimistic";
import {
  PDF_FAILURE,
  ServiceError,
  UNAVAILABLE,
  shownError,
} from "../../lib/errors";
import {
  worksheetFocus,
  type WorksheetFocus,
  type WorksheetOutcome,
} from "../../lib/keyboard";

type Progress = { step: Step; status?: JobStatus };

export default function WorksheetPage() {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<RequestErrors>({});
  const [stage, setStage] = useState<Progress>();
  const [{ sheet, pdfFailed, url }, setShown] = useState(NO_SHEET);
  const mounted = useRef(false);
  // Object URLs are revoked once no confirmed state holds them, so a
  // rolled-back request still offers the previous download.
  const [store] = useState(() =>
    createStore<SheetState>(NO_SHEET, (view, confirmed, previous) => {
      if (previous.url && previous.url !== confirmed.url)
        URL.revokeObjectURL(previous.url);
      if (mounted.current) setShown(view);
    }),
  );
  const topicInput = useRef<HTMLInputElement>(null);
  const countInput = useRef<HTMLInputElement>(null);
  const download = useRef<HTMLAnchorElement>(null);
  const retryButton = useRef<HTMLButtonElement>(null);
  const running = useRef(false);
  // The control that receives focus once the next render has placed it.
  const nextFocus = useRef<WorksheetFocus | null>(null);
  useEffect(() => {
    mounted.current = true;
    checkSession().then((user) =>
      user ? setReady(true) : setMessage(UNAVAILABLE),
    );
    return () => {
      mounted.current = false;
      const { url } = store.confirmed();
      if (url) URL.revokeObjectURL(url);
    };
  }, [store]);
  useEffect(() => {
    if (!nextFocus.current) return;
    const node =
      nextFocus.current === "questions"
        ? document.querySelector<HTMLElement>('[data-question][tabindex="0"]')
        : {
            topic: topicInput,
            count: countInput,
            retry: retryButton,
            download,
          }[nextFocus.current].current;
    if (node) {
      nextFocus.current = null;
      node.focus();
    }
  });
  function focusAfter(outcome: WorksheetOutcome) {
    nextFocus.current = worksheetFocus(outcome);
  }
  function show(next: Progress) {
    if (!mounted.current) return;
    setStage(next);
    setMessage(progressText(next.step, next.status));
  }
  async function poll<T>(read: () => Promise<T | undefined>) {
    for (let attempt = 0; attempt < 180 && mounted.current; attempt++) {
      const result = await read();
      if (result) return result;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    throw Error("Timed out");
  }
  // Status reads that fail in transit are retried before the export fails.
  async function readPdf(id: string) {
    return withRetries(
      async () => {
        const job = await progress("pdf", id);
        if (!job) throw Error("PDF status unavailable");
        return job;
      },
      (failure) => {
        if (!mounted.current) throw Error("Left the page");
        setStage({ step: "pdf", status: "running" });
        setMessage(retryText(failure));
      },
    );
  }
  async function exportPdf(id: string) {
    const update = store.apply(exporting);
    show({ step: "pdf" });
    try {
      // A poll can fail while the job still renders. Resume that job, since
      // the backend refuses a new PDF job while one is queued or running.
      let pdfId = store.view().pdfJob;
      if (pdfId && (await readPdf(pdfId)).status === "failed")
        pdfId = undefined;
      if (!pdfId) {
        const created = await renderWorksheet(id, store.view().attempt);
        if (!created) throw Error();
        if ("error" in created) throw new ServiceError(created.error);
        pdfId = created.id;
      }
      store.set(pdfJobFor(pdfId));
      const base64 = await poll(async () => {
        const job = await readPdf(pdfId);
        if (job.status === "failed") throw Error();
        if (job.result && "pdf_base64" in job.result)
          return job.result.pdf_base64;
        show({ step: "pdf", status: job.status });
      });
      if (!mounted.current) return;
      const bytes = decodePdf(base64);
      // Move focus to the result, which also replaces a focused Retry PDF.
      focusAfter("ready");
      store.commit(
        update,
        exported(
          URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })),
        ),
      );
      setStage(undefined);
      setMessage("Worksheet ready.");
    } catch (error) {
      store.rollback(update);
      if (mounted.current) focusAfter("pdf-failed");
      store.set(exportFailed);
      if (!mounted.current) return;
      setStage(undefined);
      setMessage(
        `${shownError(error, PDF_FAILURE)} Your questions are still available below. Select Retry PDF to try again.`,
      );
    }
  }
  async function generate(form: FormData) {
    const { request, errors } = validateRequest(
      String(form.get("topic") ?? ""),
      String(form.get("count") ?? ""),
    );
    setErrors(errors);
    if (!request) {
      setMessage("Fix the marked fields to request a worksheet.");
      focusAfter(errors.topic ? "invalid-topic" : "invalid-count");
      return;
    }
    running.current = true;
    setBusy(true);
    const update = store.apply(requested);
    show({ step: "questions" });
    let id = "";
    try {
      const created = await requestWorksheet(request.topic, request.count);
      if ("error" in created) throw new ServiceError(created.error);
      id = created.id;
      const result = await poll(async () => {
        const job = await worksheetStatus(id);
        if (job.result) return job.result;
        show({ step: "questions", status: job.status });
      });
      if (!mounted.current) return;
      store.commit(update, received(result, id));
    } catch (error) {
      store.rollback(update);
      running.current = false;
      if (!mounted.current) return;
      focusAfter("request-failed");
      setStage(undefined);
      const text = shownError(
        error,
        "Could not create the worksheet. Check your topic and try again.",
      );
      setMessage(store.view().sheet ? `${text} ${PREVIOUS_KEPT}` : text);
      setBusy(false);
      return;
    }
    await exportPdf(id);
    running.current = false;
    setBusy(false);
  }
  async function retry() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    // Retry PDF disappears while the PDF renders; the questions keep focus.
    focusAfter("retrying");
    await exportPdf(store.view().sheetId);
    running.current = false;
    setBusy(false);
  }
  return (
    <main className="study worksheet mx-auto max-w-xl space-y-5 pb-20">
      <Link href="/tutor" className="underline">
        ← Back to tutor
      </Link>
      <h1>Practice worksheet</h1>
      <form
        className="panel space-y-4"
        noValidate
        aria-busy={busy}
        onSubmit={(event) => {
          event.preventDefault();
          // Enter in a field still submits while a request is running.
          if (!running.current)
            void generate(new FormData(event.currentTarget));
        }}
      >
        <label className="block">
          Topic
          <input
            ref={topicInput}
            className="panel mt-1 w-full"
            name="topic"
            required
            maxLength={TOPIC_MAX}
            placeholder="Try optics or quadratics"
            aria-invalid={Boolean(errors.topic)}
            aria-describedby={errors.topic ? "topic-error" : undefined}
          />
        </label>
        {errors.topic && (
          <p id="topic-error" className="text-body-sm text-error">
            {errors.topic}
          </p>
        )}
        <label className="block">
          Number of questions
          <input
            ref={countInput}
            className="panel mt-1 w-40"
            type="number"
            name="count"
            required
            min={COUNT_MIN}
            max={COUNT_MAX}
            step={1}
            defaultValue={5}
            aria-invalid={Boolean(errors.count)}
            aria-describedby={errors.count ? "count-error" : "count-hint"}
          />
        </label>
        {errors.count ? (
          <p id="count-error" className="text-body-sm text-error">
            {errors.count}
          </p>
        ) : (
          <p id="count-hint" className="text-body-sm text-text-2">
            From {COUNT_MIN} to {COUNT_MAX}.
          </p>
        )}
        {/* Stays focusable while busy so keyboard focus is not lost. */}
        <button disabled={!ready} aria-disabled={busy}>
          Request worksheet
        </button>
      </form>
      <p role="status">{message}</p>
      {stage && (
        <div
          role="progressbar"
          aria-label="Worksheet progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPercent(stage.step, stage.status)}
          aria-valuetext={progressText(stage.step, stage.status)}
          className="h-1 rounded-full bg-surface-3"
        >
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: progressPercent(stage.step, stage.status) + "%" }}
          />
        </div>
      )}
      {pdfFailed && (
        <button
          ref={retryButton}
          type="button"
          aria-disabled={busy}
          onClick={() => void retry()}
        >
          Retry PDF
        </button>
      )}
      {url && (
        <a
          ref={download}
          className="flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-4 py-3 text-label text-on-primary hover:underline"
          href={url}
          download="worksheet.pdf"
        >
          Download worksheet PDF
        </a>
      )}
      {sheet && (
        <button type="button" onClick={() => window.print()}>
          Print worksheet
        </button>
      )}
      {sheet && <WorksheetSheet sheet={sheet} />}
      {/* Worksheet has no tab of its own, so no tab is marked current. */}
      <StudyNav />
    </main>
  );
}
