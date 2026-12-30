import { expect, test, type Page, type Route } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PDFParse } from "pdf-parse";
import { signup } from "./account";

// Server actions on /evaluate are same-origin POSTs whose body is the encoded
// argument list: grade sends the answer first, a status poll sends the kind.
async function actions(page: Page) {
  const bodies: string[] = [];
  const held: Route[] = [];
  let handle: ((body: string) => "hold" | "abort" | void) | undefined;
  await page.route("**/evaluate", (route) => {
    const request = route.request();
    if (request.method() !== "POST") return route.continue();
    const body = request.postData() ?? "";
    bodies.push(body);
    const action = handle?.(body);
    if (action === "abort") return route.abort();
    if (action === "hold") return void held.push(route);
    return route.continue();
  });
  return {
    bodies,
    on(next: typeof handle) {
      handle = next;
    },
    held: async () => {
      await expect.poll(() => held.length).toBeGreaterThan(0);
      return held.shift()!;
    },
  };
}

async function openForm(page: Page) {
  await signup(page);
  await page.goto("/evaluate");
  await expect(page.getByRole("button", { name: "Evaluate" })).toBeEnabled();
}

function upload(page: Page, text: string) {
  return page.getByLabel(/Answer script/).setInputFiles({
    name: "script.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(text),
  });
}

test("invalid scripts show an inline error and send nothing", async ({
  page,
}) => {
  await openForm(page);
  const calls = await actions(page);
  const input = page.getByLabel(/Answer script/);
  await page.getByRole("button", { name: "Evaluate" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Fix the answer script to start grading.",
  );
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(input).toHaveAccessibleDescription(
    "Choose a text file that contains your answers.",
  );
  await upload(
    page,
    Array.from({ length: 9 }, (_, i) => `Q${i + 1} x`).join("\n"),
  );
  await page.getByRole("button", { name: "Evaluate" }).click();
  await expect(input).toHaveAccessibleDescription(
    "This script has 9 questions. Upload at most 8 at a time.",
  );
  await upload(page, "x".repeat(8001));
  await page.getByRole("button", { name: "Evaluate" }).click();
  await expect(input).toHaveAccessibleDescription(
    "Choose a text file of 8000 bytes or less.",
  );
  expect(calls.bodies).toHaveLength(0);
  await expect(page.getByRole("heading", { name: "Results" })).toHaveCount(0);
});

test("per-question progress and results, a failed question retried, and the PDF", async ({
  page,
}) => {
  test.setTimeout(120000);
  await openForm(page);
  const calls = await actions(page);
  await upload(page, "Q1. Force = 6\nQ2. Speed is 3 m/s\nQ3.");
  calls.on((body) => (body.startsWith('["Force = 6"') ? "hold" : undefined));
  await page.getByRole("button", { name: "Evaluate" }).click();

  const status = page.getByRole("status");
  const bar = page.getByRole("progressbar", { name: "Grading progress" });
  const items = page.getByRole("listitem");
  const first = page.getByRole("listitem", { name: "Question 1" });
  const second = page.getByRole("listitem", { name: "Question 2" });
  const third = page.getByRole("listitem", { name: "Question 3" });
  await expect(status).toHaveText("Waiting to grade question 1 of 2…");
  await expect(bar).toHaveAttribute(
    "aria-valuetext",
    "Waiting to grade question 1 of 2…",
  );
  await expect(items).toHaveCount(3);
  await expect(first).toContainText("Waiting to grade");
  await expect(second).toContainText("Not graded yet");
  await expect(third).toContainText("Not answered");
  await expect(page.getByRole("button", { name: "Evaluate" })).toBeDisabled();

  // Let question 2 create its job, then drop its first status poll.
  let created = false;
  calls.on((body) => {
    if (body.startsWith('["Speed is 3 m/s"')) created = true;
    else if (created && body.startsWith('["evaluation"')) {
      calls.on(undefined);
      return "abort";
    }
  });
  await (await calls.held()).continue();

  await expect(first).toContainText("Graded", { timeout: 30000 });
  await expect(first).toContainText("Include units: 6 N.");
  // Stitch 07-evaluation-review: question chip and status, the answer as the
  // page, then the AI grader's Feedback card and Ask tutor about this.
  await expect(first.getByRole("heading", { level: 3 })).toHaveText(
    "Question 1",
  );
  await expect(first.getByText("✓Graded")).toBeVisible();
  await expect(first.getByText("Your answer")).toBeVisible();
  await expect(first.getByText("Force = 6", { exact: true })).toBeVisible();
  const feedback = first.getByRole("region", { name: "Feedback" });
  await expect(feedback).toContainText("AI grader");
  await expect(feedback).toContainText("Include units: 6 N.");
  const ask = feedback.getByRole("link", { name: "Ask tutor about this" });
  await expect(ask).toHaveAttribute("href", "/tutor");
  await expect(ask).toHaveAccessibleDescription("Question 1");
  await expect(third.getByRole("region", { name: "Feedback" })).toHaveCount(0);
  await expect(third).toContainText("No answer written.");
  const retry = page.getByRole("button", { name: "Retry grading" });
  await expect(retry).toBeFocused({ timeout: 30000 });
  await expect(status).toHaveText(
    "Question 2 could not be graded. The grading service did not respond. Select Retry.",
  );
  await expect(retry).toHaveAccessibleDescription("Question 2");
  await expect(second).toContainText("Not graded");
  await expect(second.getByText("✗Not graded")).toBeVisible();
  await expect(
    second.getByRole("link", { name: "Ask tutor about this" }),
  ).toHaveCount(0);
  await expect(bar).toHaveCount(0);
  await expect(page.getByText("Download annotated PDF")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Evaluate" })).toBeEnabled();

  // Retry resumes the job that was still running instead of creating one.
  const before = calls.bodies.filter((b) => b.startsWith('["Speed')).length;
  await retry.click();
  const link = page.getByRole("link", { name: "Download annotated PDF" });
  await expect(link).toBeVisible({ timeout: 60000 });
  await expect(link).toBeFocused();
  expect(calls.bodies.filter((b) => b.startsWith('["Speed')).length).toBe(
    before,
  );
  await expect(second).toContainText("Review your answer.");
  await expect(retry).toHaveCount(0);
  await expect(status).toHaveText(
    "Graded 2 of 2 questions. 1 question not answered. Annotated PDF ready.",
  );
  await expect(first).toContainText("Include units: 6 N.");

  const download = page.waitForEvent("download");
  await link.click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("annotated.pdf");
  const parser = new PDFParse({ data: await readFile(await file.path()) });
  try {
    expect((await parser.getText()).text.replace(/\s+/g, " ")).toMatch(
      /Question 1 Force = 6 Tutor annotation Include units: 6 N\. Question 2 Speed is 3 m\/s Tutor annotation Review your answer\. Question 3 Not answered\./,
    );
  } finally {
    await parser.destroy();
  }
});

test("a failed PDF export keeps the results and can be retried", async ({
  page,
}) => {
  test.setTimeout(120000);
  await openForm(page);
  const calls = await actions(page);
  await upload(page, "Force = 6");
  calls.on((body) => {
    if (body.startsWith("[[")) {
      calls.on(undefined);
      return "abort";
    }
  });
  await page.getByRole("button", { name: "Evaluate" }).click();
  const retry = page.getByRole("button", { name: "Retry PDF" });
  await expect(retry).toBeFocused({ timeout: 30000 });
  await expect(page.getByRole("status")).toHaveText(
    "Graded 1 of 1 question. The PDF could not be made. Your results are still shown below. Select Retry PDF to try again.",
  );
  await expect(page.getByRole("listitem", { name: "Answer" })).toContainText(
    "Include units: 6 N.",
  );
  await retry.click();
  await expect(
    page.getByRole("link", { name: "Download annotated PDF" }),
  ).toBeFocused({ timeout: 60000 });
  await expect(retry).toHaveCount(0);
});

test("Retry grading and Retry PDF update at once and roll back when the request fails", async ({
  page,
}) => {
  test.setTimeout(120000);
  await openForm(page);
  const calls = await actions(page);
  await upload(page, "Force = 6");
  const grading = (body: string) => body.startsWith('["Force = 6"');
  calls.on((body) => (grading(body) ? "abort" : undefined));
  await page.getByRole("button", { name: "Evaluate" }).click();
  const answer = page.getByRole("listitem", { name: "Answer" });
  const retry = page.getByRole("button", { name: "Retry grading" });
  await expect(retry).toBeFocused({ timeout: 30000 });

  // The question shows as waiting before the backend answers, and returns
  // to Not graded with its Retry grading button when the request fails.
  calls.on((body) => (grading(body) ? "hold" : undefined));
  await retry.click();
  const held = await calls.held();
  await expect(answer).toContainText("Waiting to grade");
  await expect(retry).toHaveCount(0);
  calls.on(undefined);
  await held.abort();
  await expect(answer.getByText("✗Not graded")).toBeVisible();
  await expect(retry).toBeFocused();
  await expect(page.getByRole("status")).toHaveText(
    "Answer could not be graded. The grading service did not respond. Select Retry.",
  );

  // The PDF request fails once, then Retry PDF hides while it is resent.
  calls.on((body) => (body.startsWith("[[") ? "abort" : undefined));
  await retry.click();
  const retryPdf = page.getByRole("button", { name: "Retry PDF" });
  await expect(retryPdf).toBeFocused({ timeout: 30000 });
  calls.on((body) => (body.startsWith("[[") ? "hold" : undefined));
  await retryPdf.click();
  const pdf = await calls.held();
  await expect(retryPdf).toHaveCount(0);
  calls.on(undefined);
  await pdf.abort();
  await expect(retryPdf).toBeFocused();
  await expect(answer).toContainText("Include units: 6 N.");
  await retryPdf.click();
  await expect(
    page.getByRole("link", { name: "Download annotated PDF" }),
  ).toBeFocused({ timeout: 60000 });
});

test("graded results print as paper without the form or controls", async ({
  page,
}) => {
  test.setTimeout(120000);
  await openForm(page);
  await upload(page, "Q1. Force = 6\nQ2.");
  await page.getByRole("button", { name: "Evaluate" }).click();
  const link = page.getByRole("link", { name: "Download annotated PDF" });
  await expect(link).toBeVisible({ timeout: 60000 });
  const first = page.getByRole("listitem", { name: "Question 1" });
  await expect(first).toContainText("Include units: 6 N.");

  await page.emulateMedia({ media: "print" });
  for (const hidden of [
    page.locator("form"),
    page.getByRole("status"),
    page.getByRole("link", { name: "Back to tutor" }),
    page.getByRole("heading", { name: "Evaluate an answer" }),
    link,
    first.getByRole("link", { name: "Ask tutor about this" }),
  ])
    await expect(hidden).toBeHidden();
  await expect(page.getByRole("heading", { name: "Results" })).toBeVisible();
  await expect(first.getByRole("region", { name: "Feedback" })).toBeVisible();
  const paper = await first.evaluate((node) => {
    const box = node.querySelector("p.whitespace-pre-wrap")!;
    return {
      body: getComputedStyle(document.body).backgroundColor,
      ink: getComputedStyle(box).color,
      fill: getComputedStyle(box).backgroundColor,
      breakInside: getComputedStyle(node).breakInside,
    };
  });
  expect(paper).toEqual({
    body: "rgb(255, 255, 255)",
    ink: "rgb(0, 0, 0)",
    fill: "rgba(0, 0, 0, 0)",
    breakInside: "avoid",
  });

  const parser = new PDFParse({ data: await page.pdf({ format: "A4" }) });
  try {
    const text = (await parser.getText()).text.replace(/\s+/g, " ");
    expect(text).toMatch(
      /Results Question 1 ✓ ?Graded Your answer Force = 6 Feedback AI grader Include units: 6 N\./,
    );
    expect(text).toContain("No answer written.");
    expect(text).toContain("Page 1 of 1");
    expect(text).not.toContain("Ask tutor about this");
    expect(text).not.toContain("Answer script");
  } finally {
    await parser.destroy();
  }
});
