"use server";
import { activeSession } from "../../lib/api/active";
import { studyApi } from "../../lib/api/client";
import { worksheetHtml } from "../../lib/worksheet";

async function authorization() {
  const active = await activeSession();
  if (!active) throw Error("Sign in again");
  return { Authorization: "Bearer " + active.access };
}
export async function requestWorksheet(topic: string, count: number) {
  const { data } = await studyApi().POST("/v1/jobs", {
    headers: await authorization(),
    params: { header: { "idempotency-key": crypto.randomUUID() } },
    body: { kind: "worksheet", topic: topic.trim(), question_count: count },
  });
  return data?.id;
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
  return "result" in data ? data.result : undefined;
}
export async function renderWorksheet(id: string) {
  const worksheet = await worksheetStatus(id);
  if (!worksheet) return;
  const { data } = await studyApi().POST("/v1/pdfs", {
    headers: await authorization(),
    params: { header: { "idempotency-key": "worksheet-" + id } },
    body: { html: worksheetHtml(worksheet) },
  });
  return data?.id;
}
