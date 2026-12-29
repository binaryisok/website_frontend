"use client";
import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import { checkSession } from "../auth/actions";
import { progress } from "../evaluate/actions";
import { requestWorksheet, worksheetStatus, renderWorksheet } from "./actions";
import type { Worksheet } from "../../lib/worksheet";

export default function WorksheetPage() {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [sheet, setSheet] = useState<Worksheet>();
  const [url, setUrl] = useState("");
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    checkSession().then((user) =>
      user ? setReady(true) : setMessage("Study service unavailable."),
    );
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function poll<T>(read: () => Promise<T | undefined>) {
    for (let attempt = 0; attempt < 180 && mounted.current; attempt++) {
      const result = await read();
      if (result) return result;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    throw Error("Timed out");
  }
  async function generate(form: FormData) {
    setBusy(true);
    setSheet(undefined);
    setUrl("");
    setMessage("Creating your worksheet…");
    let created = false;
    try {
      const id = await requestWorksheet(
        String(form.get("topic")),
        Number(form.get("count")),
      );
      if (!id) throw Error();
      const result = await poll(() => worksheetStatus(id));
      if (!mounted.current) return;
      created = true;
      setSheet(result);
      setMessage("Preparing PDF…");
      const pdfId = await renderWorksheet(id);
      if (!pdfId) throw Error();
      const base64 = await poll(async () => {
        const job = await progress("pdf", pdfId);
        if (!job || job.status === "failed") throw Error();
        return job.result && "pdf_base64" in job.result
          ? job.result.pdf_base64
          : undefined;
      });
      if (!mounted.current) return;
      setUrl(
        URL.createObjectURL(
          new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], {
            type: "application/pdf",
          }),
        ),
      );
      setMessage("Worksheet ready.");
    } catch {
      setMessage(
        created
          ? "PDF export failed. Your questions are still available below."
          : "Could not create the worksheet. Check your topic and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto max-w-xl space-y-5">
      <Link href="/tutor">Back to tutor</Link>
      <h1>Practice worksheet</h1>
      <form
        className="panel space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void generate(new FormData(event.currentTarget));
        }}
      >
        <label className="block">
          Topic
          <input
            className="block w-full bg-surface-2 p-3"
            name="topic"
            required
            pattern=".*\S.*"
            maxLength={160}
            placeholder="Try optics or quadratics"
          />
        </label>
        <label className="block">
          Number of questions
          <input
            className="block bg-surface-2 p-3"
            type="number"
            name="count"
            required
            min={1}
            max={50}
            defaultValue={5}
          />
        </label>
        <button disabled={!ready || busy}>Request worksheet</button>
      </form>
      <p role="status">{message}</p>
      {url && (
        <a className="chip" href={url} download="worksheet.pdf">
          Download worksheet PDF
        </a>
      )}
      {sheet && (
        <section className="panel space-y-4 break-words">
          <h2>{sheet.topic}</h2>
          <ol className="list-decimal pl-5 space-y-4">
            {sheet.questions.map(({ prompt, answer }, i) => (
              <li key={i}>
                {prompt}
                {answer && (
                  <details>
                    <summary>Show answer</summary>
                    {answer}
                  </details>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}
