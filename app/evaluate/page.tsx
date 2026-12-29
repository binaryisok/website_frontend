"use client";
import { useEffect, useState } from "react";
import { checkSession } from "../auth/actions";
import { submit, progress } from "./actions";
async function result(input: { script: string; feedback?: string }) {
  const id = await submit(input);
  if (!id) throw Error();
  for (let i = 0; i < 240; i++) {
    const job = await progress(
      input.feedback === undefined ? "evaluation" : "pdf",
      id,
    );
    if (!job || job.status === "failed") throw Error();
    if (job.result) return job.result;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw Error();
}
export default function Evaluate() {
  const [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [url, setUrl] = useState("");
  useEffect(() => {
    checkSession().then((user) => {
      if (user) setReady(true);
      else setMessage("Study service unavailable.");
    });
  }, []);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  async function evaluate(file: File) {
    setUrl("");
    if (file.size > 8000 || !file.size)
      return setMessage("Choose a text file between 1 and 8000 bytes.");
    setBusy(true);
    try {
      const script = await file.text();
      setMessage("Evaluating…");
      const grade = await result({ script });
      if (!("feedback" in grade)) throw Error();
      setMessage(grade.feedback);
      const pdf = await result({ script, feedback: grade.feedback });
      if (!("pdf_base64" in pdf)) throw Error();
      setUrl(
        URL.createObjectURL(
          new Blob(
            [Uint8Array.from(atob(pdf.pdf_base64), (c) => c.charCodeAt(0))],
            { type: "application/pdf" },
          ),
        ),
      );
    } catch {
      setMessage(
        "Could not complete evaluation or export. Check your file and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="space-y-6">
      <h1>Evaluate an answer</h1>
      <form
        className="panel space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void evaluate(
            new FormData(event.currentTarget).get("script") as File,
          );
        }}
      >
        <label className="block">
          Answer script (.txt, up to 8000 bytes)
          <input
            className="block"
            required
            type="file"
            name="script"
            accept=".txt"
          />
        </label>
        <button disabled={!ready || busy}>Evaluate</button>
      </form>
      <p role="status">{message}</p>
      {url && (
        <a className="underline" download="annotated.pdf" href={url}>
          Download annotated PDF
        </a>
      )}
    </main>
  );
}
