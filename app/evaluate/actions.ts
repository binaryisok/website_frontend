"use server";
import { cookies } from "next/headers";
import { activeSession } from "../../lib/api/active";
import { studyApi } from "../../lib/api/client";
import {
  QUESTION_MAX,
  SCRIPT_MAX_BYTES,
  evaluationHtml,
} from "../../lib/evaluation";

type Created = { id: string } | { error: "limit" | "failed" };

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

function created(response: {
  data?: { id: string };
  response: Response;
}): Created {
  if (response.data) return { id: response.data.id };
  return { error: response.response.status === 429 ? "limit" : "failed" };
}

export async function grade(script: string, key: string): Promise<Created> {
  if (!text(script, SCRIPT_MAX_BYTES) || !/\S/.test(script))
    return { error: "failed" };
  if (typeof key !== "string" || !keyPattern.test(key))
    return { error: "failed" };
  return created(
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
    return { error: "failed" };
  const html = evaluationHtml(
    results.map(({ label, answer, feedback }) => ({ label, answer, feedback })),
  );
  if (Buffer.byteLength(html) > 32768) return { error: "failed" };
  return created(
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
