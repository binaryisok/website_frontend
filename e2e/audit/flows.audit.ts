import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { PDFParse } from "pdf-parse";
import { microphone } from "../account";

// Walks the real web flows against the platform stack, screenshots every
// step into docs/ui-audit/web/ and records each failed expectation together
// with console errors and failed responses for docs/ui-audit/FINDINGS.md.
const shots = "docs/ui-audit/web";
type Note = { shot: string; step: string; problem: string };
const notes: Note[] = [];
let index = 0;

async function step(page: Page, name: string, check: () => Promise<void>) {
  const shot = `${String(++index).padStart(2, "0")}-${name}.png`;
  try {
    await check();
  } catch (error) {
    notes.push({
      shot,
      step: name,
      problem: String((error as Error).message)
        .replace(/\u001b\[\d+m/g, "")
        .split("\n")[0],
    });
    expect.soft(error, `${name}: ${shot}`).toBeUndefined();
  }
  // Let entrance fades finish so a screenshot does not catch a half-drawn
  // turn. Looping or paused animations never finish, so wait at most 1 s.
  await page.evaluate(() =>
    Promise.race([
      Promise.all(
        document.getAnimations().map((a) => a.finished.catch(() => undefined)),
      ),
      new Promise((done) => setTimeout(done, 1000)),
    ]),
  );
  await page.screenshot({ path: `${shots}/${shot}`, fullPage: true });
}

test("register, attest, tutor text and voice, worksheet, PDF, sign-out", async ({
  page,
}) => {
  test.setTimeout(300000);
  await mkdir(shots, { recursive: true });
  const console: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") console.push(`${m.location().url} ${m.text()}`);
  });
  page.on("pageerror", (e) => console.push(`${page.url()} ${e.message}`));
  page.on("response", (r) => {
    if (r.status() >= 400) console.push(`${r.status()} ${r.url()}`);
  });
  await microphone(page);
  const email = randomUUID() + "@example.org";
  const answers = page.getByRole("log").locator('.answer[aria-busy="false"]');

  await step(page, "landing", async () => {
    await page.goto("/");
    await expect(page.getByRole("heading").first()).toBeVisible();
  });
  await step(page, "auth-sign-in", async () => {
    await page.goto("/auth");
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });
  await step(page, "register-form", async () => {
    await page.getByText("Create an account").click();
    await expect(page.getByLabel(/I confirm I am 18/)).not.toBeChecked();
    await expect(
      page.getByLabel(/I agree that my questions/),
    ).not.toBeChecked();
  });
  await step(page, "register-without-attestation", async () => {
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByLabel("Email")).toHaveCount(0);
  });
  await step(page, "attest-checked", async () => {
    await page.getByLabel(/I confirm I am 18/).check();
    await page.getByLabel(/I agree that my questions/).check();
    await expect(page.getByLabel(/I confirm I am 18/)).toBeChecked();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Email").fill(email);
    await page.getByLabel(/Password/).fill(randomUUID());
  });
  await step(page, "registered", async () => {
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText(email)).toBeVisible({ timeout: 15000 });
    await expect(page.getByLabel("Your question")).toBeVisible();
  });
  await step(page, "tutor-text-question", async () => {
    await page.getByLabel("Your question").fill("What is 2+2?");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByRole("log")).toContainText("2+2");
  });
  await step(page, "tutor-text-answer", async () => {
    await expect(answers.last()).toContainText(/2\s*\+\s*2\s*=\s*4/, {
      timeout: 45000,
    });
  });
  await step(page, "voice-recording", async () => {
    await page.getByText("Record voice", { exact: true }).click();
    await expect(page.getByRole("timer")).toBeVisible();
    await page.waitForTimeout(1500);
  });
  await step(page, "voice-reply", async () => {
    const before = await answers.count();
    await page.getByRole("button", { name: "Send recording" }).click();
    await expect(answers).toHaveCount(before + 1, { timeout: 45000 });
    // F18: match the failed-turn marker from TutorLog, not the error copy,
    // which changes with the copy rules.
    await expect(answers.last()).not.toContainText(
      /Not finished|Stopped|No text/,
    );
  });
  await step(page, "worksheet-form", async () => {
    const link = page.getByRole("link", { name: "Create worksheet" });
    // Keep auditing the later steps when the tutor offers no way in.
    const visible = await link
      .waitFor({ timeout: 5000 })
      .then(() => true)
      .catch(() => false);
    if (visible) await link.click();
    else await page.goto("/worksheet");
    await expect(page.getByLabel("Topic")).toBeVisible();
    expect(visible, "Create worksheet link on the tutor").toBe(true);
  });
  await step(page, "worksheet-questions", async () => {
    await page.getByLabel("Topic").fill("Optics");
    await page.getByLabel("Number of questions").fill("2");
    await page.getByRole("button", { name: "Request worksheet" }).click();
    await expect(page.getByRole("listitem")).toHaveCount(2, { timeout: 30000 });
  });
  let pdf = "";
  await step(page, "worksheet-pdf-ready", async () => {
    const link = page.getByRole("link", { name: "Download worksheet PDF" });
    await expect(link).toBeVisible({ timeout: 90000 });
    const download = page.waitForEvent("download");
    await link.click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("worksheet.pdf");
    const parser = new PDFParse({ data: await readFile(await file.path()) });
    try {
      pdf = (await parser.getText()).text.replace(/\s+/g, " ");
    } finally {
      await parser.destroy();
    }
    expect(pdf).toMatch(/Optics/);
    expect(pdf).toMatch(/Answer key/);
  });
  await step(page, "back-to-tutor", async () => {
    await page.getByRole("link", { name: "Back to tutor" }).click();
    await expect(page.getByLabel("Your question")).toBeVisible();
    await expect(page.getByRole("log")).toContainText("2+2", { timeout: 5000 });
  });
  await step(page, "signed-out", async () => {
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });
  await step(page, "tutor-after-sign-out", async () => {
    await page.goto("/tutor");
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    await expect(page.getByLabel("Your question")).toHaveCount(0);
  });
  await step(page, "worksheet-after-sign-out", async () => {
    await page.goto("/worksheet");
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByLabel("Topic")).toHaveCount(0);
  });

  await writeFile(
    "test-results/ui-audit/observations.json",
    JSON.stringify({ email, notes, console, pdf }, null, 2),
  );
});
