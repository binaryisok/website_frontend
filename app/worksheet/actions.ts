"use server";
import { activeSession } from "../../lib/api/active";
import { studyApi } from "../../lib/api/client";
import { friendlyError } from "../../lib/errors";
import { pdfKey, validateRequest, worksheetHtml } from "../../lib/worksheet";

async function authorization() {
  const active = await activeSession();
  if (!active) throw Error("Sign in again");
  return { Authorization: "Bearer " + active.access };
}
export async function requestWorksheet(topic: string, count: number) {
  const { request } = validateRequest(String(topic), String(count));
  if (!request) return { error: friendlyError("worksheet") };
  const result = await studyApi().POST("/v1/jobs", {
    headers: await authorization(),
    params: { header: { "idempotency-key": crypto.randomUUID() } },
    body: {
      kind: "worksheet",
      topic: request.topic,
      question_count: request.count,
    },
  });
  // `error` is a friendly message for the student, never backend text.
  return result.data
    ? { id: result.data.id }
    : { error: friendlyError("worksheet", result) };
}
export async function worksheetStatus(id: string) {
  const { data } = await studyApi().GET("/v1/jobs/{id}", {
    params: { path: { id } },
    headers: {
      ...(await authorization()),
      Accept: "application/vnd.study.worksheet+json",
    },
  });
  if (!data || data.status === "failed") throw Error("Worksheet unavailable");
  return {
    status: data.status,
    result: "result" in data ? data.result : undefined,
  };
}
export async function renderWorksheet(id: string, attempt = 0) {
  if (!Number.isInteger(attempt) || attempt < 0 || attempt > 99) return;
  const worksheet = (await worksheetStatus(id)).result;
  if (!worksheet) return;
  const result = await studyApi().POST("/v1/pdfs", {
    headers: await authorization(),
    params: { header: { "idempotency-key": pdfKey(id, attempt) } },
    body: { html: worksheetHtml(worksheet) },
  });
  return result.data
    ? { id: result.data.id }
    : { error: friendlyError("worksheet-pdf", result) };
}
