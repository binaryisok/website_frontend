import type { paths } from "./api/schema";

type Job =
  paths["/v1/jobs/{id}"]["get"]["responses"][200]["content"]["application/vnd.study.worksheet+json"];
export type Worksheet = NonNullable<Job["result"]>;

function escapeText(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function worksheetHtml({ topic, questions }: Worksheet) {
  const prompts = questions
    .map(({ prompt }, i) => `<p>${i + 1}. ${escapeText(prompt)}</p>`)
    .join("");
  const key = questions
    .map(({ answer }, i) =>
      answer ? `<p>${i + 1}. ${escapeText(answer)}</p>` : "",
    )
    .join("");
  return `<h1>${escapeText(topic)}</h1>${prompts}${key ? "<h2>Answer key</h2>" + key : ""}`;
}
