"use client";
import { useEffect, useRef, useState } from "react";
import { transcriptPdf, transcriptPdfStatus } from "../app/tutor/actions";
import { PDF_FAILURE } from "../lib/errors";
import type { Turn } from "../lib/socket/state";
import {
  OMITTED_NOTE,
  transcriptFilename,
  transcriptMarkdown,
} from "../lib/transcript";
import { decodePdf } from "../lib/worksheet";

export const PDF_PROGRESS = "Rendering the transcript PDF…";
export const PDF_READY = "Transcript PDF ready.";
// PDF messages from lib/errors.ts state the cause; this adds the next step.
const PDF_NEXT = "Select Export PDF to try again, or export Markdown.";
export const PDF_FAILED = PDF_FAILURE + " " + PDF_NEXT;
function withNextStep(message: string) {
  return /wait|sign in|markdown/i.test(message)
    ? message
    : message + " " + PDF_NEXT;
}

function save(href: string, name: string) {
  const link = document.createElement("a");
  link.href = href;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
}

// Export buttons for a finished conversation. The tutor unmounts this while
// an answer is written, so a new question also drops a stale PDF link.
// Messages go to the tutor's single status region through `announce`.
export function TutorExport({
  turns,
  announce,
}: {
  turns: Turn[];
  announce: (message: string) => void;
}) {
  const [pdf, setPdf] = useState<{ url: string; name: string }>();
  const [exporting, setExporting] = useState(false);
  const link = useRef<HTMLAnchorElement>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (pdf) link.current?.focus();
    return () => {
      if (pdf) URL.revokeObjectURL(pdf.url);
    };
  }, [pdf]);
  function exportMarkdown() {
    const now = new Date();
    const href = URL.createObjectURL(
      new Blob([transcriptMarkdown(turns, now)], {
        type: "text/markdown;charset=utf-8",
      }),
    );
    save(href, transcriptFilename(now, "md"));
    setTimeout(() => URL.revokeObjectURL(href), 1000);
    announce("Transcript saved as Markdown.");
  }
  async function exportPdf() {
    const now = new Date();
    setExporting(true);
    setPdf(undefined);
    announce(PDF_PROGRESS);
    try {
      const job = await transcriptPdf(
        turns.map(({ question, answer, status }) => ({
          question,
          answer,
          status,
        })),
        now.getTime(),
      );
      if ("error" in job) {
        if (mounted.current) announce(withNextStep(job.error));
        return;
      }
      for (let attempt = 0; attempt < 180 && mounted.current; attempt++) {
        const status = await transcriptPdfStatus(job.id);
        if (!status || status.status === "failed") break;
        if (status.result) {
          const bytes = decodePdf(status.result.pdf_base64);
          if (!mounted.current) return;
          const url = URL.createObjectURL(
            new Blob([bytes], { type: "application/pdf" }),
          );
          setPdf({ url, name: transcriptFilename(now, "pdf") });
          announce(PDF_READY + (job.omitted ? " " + OMITTED_NOTE : ""));
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
      if (mounted.current) announce(PDF_FAILED);
    } catch {
      if (mounted.current) announce(PDF_FAILED);
    } finally {
      if (mounted.current) setExporting(false);
    }
  }
  return (
    <div
      role="group"
      aria-label="Export transcript"
      className="mb-4 flex flex-wrap items-center gap-2"
    >
      <button type="button" onClick={exportMarkdown}>
        Export Markdown
      </button>
      {/* Stays focusable while exporting so keyboard focus is not lost. */}
      <button
        type="button"
        aria-disabled={exporting}
        onClick={() => {
          if (!exporting) void exportPdf();
        }}
      >
        Export PDF
      </button>
      {pdf && (
        <a ref={link} className="chip" download={pdf.name} href={pdf.url}>
          Download transcript PDF
        </a>
      )}
    </div>
  );
}
