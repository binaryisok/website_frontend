import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PDFParse } from "pdf-parse";
import { signup } from "./account";
test("attested signup, tutor answer, worksheet upload and annotated PDF", async ({
  page,
}) => {
  await signup(page);
  await page.getByLabel("Your question").fill("Explain acceleration");
  await page.getByRole("button", { name: "Send" }).click();
  const reply = page.getByRole("log").locator('[aria-busy="false"]');
  await expect(reply).toContainText("First step. Second step.");
  await page.getByRole("link", { name: "Evaluate worksheet" }).click();
  await expect(page).toHaveURL(/\/evaluate$/);
  await page.getByLabel(/Answer script/).setInputFiles({
    name: "worksheet.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Force = 6"),
  });
  await page.getByRole("button", { name: "Evaluate" }).click();
  await expect(page.getByRole("listitem", { name: "Answer" })).toContainText(
    "Include units: 6 N.",
    { timeout: 15000 },
  );
  const download = page.waitForEvent("download");
  await page.getByText("Download annotated PDF").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("annotated.pdf");
  const parser = new PDFParse({ data: await readFile(await file.path()) });
  try {
    expect((await parser.getText()).text).toMatch(
      /Force = 6.*Tutor annotation.*Include units: 6 N\./s,
    );
  } finally {
    await parser.destroy();
  }
});
test("PYQ practice to scored results", async ({ page }) => {
  await page.goto("/dashboard");
  await page.getByText("PYQ practice").click();
  await page.getByLabel("5/7").check();
  await page.getByText("Submit answer").click();
  await expect(
    page.getByRole("heading", { name: "Score 1 / 1" }),
  ).toBeVisible();
  await expect(page.getByText(/5 known answers/)).toBeVisible();
});
test("a fresh visitor can view a shared incorrect attempt", async ({
  page,
  browser,
}) => {
  await page.goto("/pyq");
  await page.getByLabel("1/12").check();
  await page.getByText("Submit answer").click();
  const link = await page
    .getByText("Share result")
    .evaluate((a) => (a as HTMLAnchorElement).href);
  const guest = await browser.newPage();
  try {
    await guest.goto(link);
    await expect(guest.getByText("Score 0 / 1")).toBeVisible();
    await expect(guest.getByText("Selected answer: 1/12")).toBeVisible();
    await expect(guest.getByText("Correct answer: 5/7")).toBeVisible();
    await expect(guest.getByRole("radio")).toHaveCount(0);
  } finally {
    await guest.close();
  }
});
