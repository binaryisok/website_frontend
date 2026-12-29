"use server";
import { cookies } from "next/headers";
import { activeSession } from "../../lib/api/active";
import { studyApi } from "../../lib/api/client";
import { friendlyError, type Action } from "../../lib/errors";
import {
  QUESTION_MAX,
  SCRIPT_MAX_BYTES,
  evaluationHtml,
} from "../../lib/evaluation";

// `error` is a friendly message for the student, never backend text.
type Created = { id: string } | { error: string };

async function authorization() {
  const active = await activeSession();
  if (!active) throw Error("Sign in again");
  return { Authorization: "Bearer " + active.access };
}
function text(value: unknown, max: number) {
  return typeof value === "string" && Buffer.byteLength(value) <= max;
}
// Same pattern as the idempotency-key header in the backend contract.
const keyPattern = /^[A-Za-z0-9._:-]{1,128}$/;

function created(
  action: Action,
  result: { data?: { id: string }; error?: unknown; response: Response },
): Created {
  if (result.data) return { id: result.data.id };
  return { error: friendlyError(action, result) };
}

export async function grade(script: string, key: string): Promise<Created> {
  if (!text(script, SCRIPT_MAX_BYTES) || !/\S/.test(script))
    return { error: friendlyError("evaluation") };
  if (typeof key !== "string" || !keyPattern.test(key))
    return { error: friendlyError("evaluation") };
  return created(
    "evaluation",
    await studyApi().POST("/v1/evaluations", {
      headers: await authorization(),
      params: { header: { "idempotency-key": key } },
      body: { script },
    }),
  );
}

export async function annotate(
  results: { label: string; answer: string; feedback?: string }[],
): Promise<Created> {
  if (
    !Array.isArray(results) ||
    !results.length ||
    results.length > QUESTION_MAX ||
    !results.every(
      (result) =>
        text(result?.label, 40) &&
        text(result.answer, SCRIPT_MAX_BYTES) &&
        (result.feedback === undefined ||
          text(result.feedback, SCRIPT_MAX_BYTES * 4)),
    )
  )
    return { error: friendlyError("pdf") };
  const html = evaluationHtml(
    results.map(({ label, answer, feedback }) => ({ label, answer, feedback })),
  );
  if (Buffer.byteLength(html) > 32768)
    return {
      error: friendlyError("pdf", { error: { code: "PAYLOAD_TOO_LARGE" } }),
    };
  return created(
    "pdf",
    await studyApi().POST("/v1/pdfs", {
      headers: await authorization(),
      params: { header: { "idempotency-key": crypto.randomUUID() } },
      body: { html },
    }),
  );
}

// Also polls worksheet PDFs. Reads the access cookie without a refresh.
export async function progress(kind: "evaluation" | "pdf", id: string) {
  const options = {
    headers: {
      Authorization: "Bearer " + (await cookies()).get("study-access")?.value,
    },
    params: { path: { id } },
  };
  const response =
    kind === "evaluation"
      ? await studyApi().GET("/v1/evaluations/{id}", options)
      : await studyApi().GET("/v1/pdfs/{id}", options);
  return response.data;
}
