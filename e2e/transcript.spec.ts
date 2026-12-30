import { signup } from "./account";
import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PDFParse } from "pdf-parse";

const today = () => new Date().toISOString().slice(0, 10);

test("the tutor transcript exports as Markdown and as a PDF", async ({
  page,
}) => {
  await signup(page);
  const exports = page.getByRole("group", { name: "Export transcript" });
  // Nothing to export before the first question.
  await expect(exports).toHaveCount(0);
  await page.getByLabel("Your question").fill("Explain acceleration");
  await page.keyboard.press("Enter");
  await expect(page.locator(".answer")).toHaveText("First step. Second step.");

  const [markdown] = await Promise.all([
    page.waitForEvent("download"),
    exports.getByRole("button", { name: "Export Markdown" }).click(),
  ]);
  expect(markdown.suggestedFilename()).toBe(`tutor-transcript-${today()}.md`);
  expect(await readFile(await markdown.path(), "utf8")).toBe(
    [
      "# Tutor transcript",
      `Exported ${today()}`,
      "## Question 1",
      "> Explain acceleration",
      "First step. Second step.",
    ].join("\n\n") + "\n",
  );
  await expect(page.getByRole("status")).toHaveText(
    "Transcript saved as Markdown.",
  );

  await exports.getByRole("button", { name: "Export PDF" }).click();
  const link = page.getByRole("link", { name: "Download transcript PDF" });
  await expect(link).toBeFocused({ timeout: 60000 });
  await expect(page.getByRole("status")).toHaveText("Transcript PDF ready.");
  const [pdf] = await Promise.all([
    page.waitForEvent("download"),
    link.click(),
  ]);
  expect(pdf.suggestedFilename()).toBe(`tutor-transcript-${today()}.pdf`);
  const parser = new PDFParse({ data: await readFile(await pdf.path()) });
  const { text } = await parser.getText();
  await parser.destroy();
  for (const part of [
    "Tutor transcript",
    "Question 1",
    "Explain acceleration",
    "First step. Second step.",
  ])
    expect(text).toContain(part);

  // A new question unmounts the exports, so the stale PDF link is gone.
  await page.getByLabel("Your question").fill("explain momentum");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("log")).toContainText("explain momentum");
  await expect(exports).toBeVisible();
  await expect(link).toHaveCount(0);
});

test("a failed transcript PDF says so and can be tried again", async ({
  page,
}) => {
  await signup(page);
  await page.getByLabel("Your question").fill("Explain acceleration");
  await page.keyboard.press("Enter");
  await expect(page.locator(".answer")).toHaveText("First step. Second step.");
  let calls = 0;
  // Server actions are POSTs to the page; fail only the first PDF request.
  await page.route("**/tutor", async (route) => {
    const request = route.request();
    if (request.method() === "POST" && !calls++) return route.abort();
    return route.continue();
  });
  const button = page.getByRole("button", { name: "Export PDF" });
  await button.click();
  await expect(page.getByRole("status")).toHaveText(
    "The PDF could not be made. Select Export PDF to try again, or export Markdown.",
  );
  await expect(button).toBeFocused();
  await button.click();
  await expect(
    page.getByRole("link", { name: "Download transcript PDF" }),
  ).toBeFocused({ timeout: 60000 });
});
