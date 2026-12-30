"use server";
import { activeSession } from "../../lib/api/active";
import { studyApi } from "../../lib/api/client";
import { friendlyError } from "../../lib/errors";
import { transcriptHtml, validTurns } from "../../lib/transcript";

async function authorization() {
  const active = await activeSession();
  if (!active) throw Error("Sign in again");
  return { Authorization: "Bearer " + active.access };
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Starts a PDF job for the conversation. `error` is a friendly message for
// the student, never backend text. `omitted` counts the oldest turns left out
// to fit the contract's markup limit.
export async function transcriptPdf(
  turns: unknown,
  now: number,
): Promise<{ id: string; omitted: number } | { error: string }> {
  const checked = validTurns(turns);
  const date = new Date(Number.isFinite(now) ? now : Date.now());
  if (!checked || Number.isNaN(date.getTime()))
    return { error: friendlyError("transcript-pdf") };
  const { html, omitted } = transcriptHtml(checked, date);
  if (!html)
    return {
      error: friendlyError("transcript-pdf", {
        error: { code: "PAYLOAD_TOO_LARGE" },
      }),
    };
  const result = await studyApi().POST("/v1/pdfs", {
    headers: await authorization(),
    params: { header: { "idempotency-key": crypto.randomUUID() } },
    body: { html },
  });
  return result.data
    ? { id: result.data.id, omitted }
    : { error: friendlyError("transcript-pdf", result) };
}

export async function transcriptPdfStatus(id: string) {
  if (typeof id !== "string" || !uuid.test(id)) return undefined;
  const { data } = await studyApi().GET("/v1/pdfs/{id}", {
    headers: await authorization(),
    params: { path: { id } },
  });
  return data;
}
