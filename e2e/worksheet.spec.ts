import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PDFParse } from "pdf-parse";
import { signup } from "./account";

test("attested registration, tutor chat, generated worksheet and PDF", async ({
  page,
}) => {
  test.setTimeout(180000);
  await signup(page);
  await page.getByLabel("Your question").fill("What is 2+2?");
  await page.getByRole("button", { name: "Send" }).click();
  const answer = page.getByRole("log").locator('.answer[aria-busy="false"]');
  await expect(answer).toContainText(
    process.env.PLATFORM_URL
      ? /2\s*\+\s*2\s*=\s*4/
      : "First step. Second step.",
    { timeout: 45000 },
  );
  await page.getByRole("link", { name: "Create worksheet" }).click();
  await page.getByLabel("Topic").fill("Optics");
  await page.getByLabel("Number of questions").fill("2");
  await page.getByRole("button", { name: "Request worksheet" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(2, { timeout: 30000 });
  await expect(page.getByRole("listitem").last()).toContainText(
    "focal length 2 cm",
  );
  const link = page.getByRole("link", { name: "Download worksheet PDF" });
  await expect(link).toBeVisible({ timeout: 90000 });
  const download = page.waitForEvent("download");
  await link.click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("worksheet.pdf");
  const parser = new PDFParse({ data: await readFile(await file.path()) });
  try {
    const text = (await parser.getText()).text.replace(/\s+/g, " ");
    expect(text).toMatch(
      /Optics.*focal length 1 cm.*focal length 2 cm.*Answer key.*4 cm behind the lens/,
    );
  } finally {
    await parser.destroy();
  }
  await page.getByRole("link", { name: "Back to tutor" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await page.goto("/tutor");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(page.getByLabel("Your question")).toHaveCount(0);
});
