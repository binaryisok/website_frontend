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
  TOPIC_MAX,
  decodePdf,
  progressPercent,
  progressText,
  retryText,
  validateRequest,
  withRetries,
  type JobStatus,
  type RequestErrors,
  type Step,
  type Worksheet,
} from "../../lib/worksheet";
import { ServiceError, shownError } from "../../lib/errors";

type Progress = { step: Step; status?: JobStatus };

export default function WorksheetPage() {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<RequestErrors>({});
  const [stage, setStage] = useState<Progress>();
  const [sheet, setSheet] = useState<Worksheet>();
  const [sheetId, setSheetId] = useState("");
  const [pdfFailed, setPdfFailed] = useState(false);
  const [url, setUrl] = useState("");
  const mounted = useRef(false);
  const attempt = useRef(0);
  const pdfJob = useRef<string>(undefined);
  const topicInput = useRef<HTMLInputElement>(null);
  const countInput = useRef<HTMLInputElement>(null);
  const download = useRef<HTMLAnchorElement>(null);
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
    // Move focus to the result, which also replaces a focused Retry PDF.
    if (url) download.current?.focus();
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);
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
    show({ step: "pdf" });
    try {
      // A poll can fail while the job still renders. Resume that job, since
      // the backend refuses a new PDF job while one is queued or running.
      let pdfId = pdfJob.current;
      if (pdfId && (await readPdf(pdfId)).status === "failed")
        pdfId = undefined;
      if (!pdfId) {
        const created = await renderWorksheet(id, attempt.current);
        if (!created) throw Error();
        if ("error" in created) throw new ServiceError(created.error);
        pdfId = created.id;
      }
      pdfJob.current = pdfId;
      const base64 = await poll(async () => {
        const job = await readPdf(pdfId);
        if (job.status === "failed") throw Error();
        if (job.result && "pdf_base64" in job.result)
          return job.result.pdf_base64;
        show({ step: "pdf", status: job.status });
      });
      if (!mounted.current) return;
      const bytes = decodePdf(base64);
      setUrl(
        URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })),
      );
      setStage(undefined);
      setPdfFailed(false);
      setMessage("Worksheet ready.");
    } catch (error) {
      if (!mounted.current) return;
      attempt.current++;
      setStage(undefined);
      setPdfFailed(true);
      setMessage(
        `${shownError(error, "PDF export failed.")} Your questions are still available below. Select Retry PDF to try again.`,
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
      (errors.topic ? topicInput : countInput).current?.focus();
      return;
    }
    setBusy(true);
    setSheet(undefined);
    setSheetId("");
    setPdfFailed(false);
    setUrl("");
    attempt.current = 0;
    pdfJob.current = undefined;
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
      setSheet(result);
      setSheetId(id);
    } catch (error) {
      if (!mounted.current) return;
      setStage(undefined);
      setMessage(
        shownError(
          error,
          "Could not create the worksheet. Check your topic and try again.",
        ),
      );
      setBusy(false);
      return;
    }
    await exportPdf(id);
    setBusy(false);
  }
  async function retry() {
    setBusy(true);
    await exportPdf(sheetId);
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
        <button disabled={!ready || busy}>Request worksheet</button>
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
        <button type="button" disabled={busy} onClick={() => void retry()}>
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
