import { test, expect, type Page } from "@playwright/test";
async function complete(page: Page) {
  await page.goto("/practice/physics");
  for (const [answer, next] of [
    ["10 m", "Next question"],
    ["4", "See results"],
  ]) {
    await page.getByLabel(answer, { exact: true }).check();
    await page.getByText("Check answer").click();
    await page.getByText(next).click();
  }
}
test("saved results, interrupted retry, correction and deletion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 720 });
  await complete(page);
  await page.getByText("My review").click();
  await expect(page.getByText("Physics · 1 / 2")).toBeVisible();
  await page.getByText("Retry missed (1)").click();
  await page.getByLabel("20 m", { exact: true }).check();
  await page.getByText("Check answer").click();
  await page.reload();
  await expect(page.getByText("Physics · 1 / 2")).toBeVisible();
  await page.getByText("Retry missed (1)").click();
  await page.getByLabel("20 m", { exact: true }).check();
  await page.getByText("Check answer").click();
  await page.getByText("See results").click();
  await page.getByText("Back to review").click();
  await expect(page.getByText("Physics · 2 / 2")).toBeVisible();
  await expect(page.getByText("All correct")).toBeVisible();
  page.once("dialog", (d) => d.dismiss());
  await page.getByText("Clear results").click();
  await expect(page.getByText("All correct")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Clear results").click();
  await page.reload();
  await expect(page.getByText(/Complete a set/)).toBeVisible();
});
test("practice survives denied storage", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw Error("denied");
      },
    }),
  );
  await complete(page);
  await expect(page.getByText(/Result not saved/)).toBeVisible();
  await page.getByText("My review").click();
  await expect(page.getByText(/Browser storage unavailable/)).toBeVisible();
});
