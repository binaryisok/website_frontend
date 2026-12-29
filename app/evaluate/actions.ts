"use server";
import { cookies } from "next/headers";
import { studyApi } from "../../lib/api/client";

async function authorization() {
  return {
    Authorization: "Bearer " + (await cookies()).get("study-access")?.value,
  };
}
function section(title: string, text: string) {
  const escaped = text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  return `<h2>${title}</h2><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${escaped}</pre>`;
}
export async function submit(input: { script: string; feedback?: string }) {
  const options = {
    headers: await authorization(),
    params: { header: { "idempotency-key": crypto.randomUUID() } },
  };
  const response =
    input.feedback === undefined
      ? await studyApi().POST("/v1/evaluations", {
          ...options,
          body: { script: input.script },
        })
      : await studyApi().POST("/v1/pdfs", {
          ...options,
          body: {
            html:
              section("Submitted answer", input.script) +
              section("Tutor annotation", input.feedback),
          },
        });
  return response.data?.id;
}
export async function progress(kind: "evaluation" | "pdf", id: string) {
  const options = { headers: await authorization(), params: { path: { id } } };
  const response =
    kind === "evaluation"
      ? await studyApi().GET("/v1/evaluations/{id}", options)
      : await studyApi().GET("/v1/pdfs/{id}", options);
  return response.data;
}
