import { test, expect } from "@playwright/test";
test("guest practice with keyboard and retry", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Physics/ }).click();
  const button = page.getByRole("button", { name: "Check answer" });
  await expect(button).toBeDisabled();
  const radio = page.getByRole("radio").first();
  await radio.press("Space");
  await button.press("Enter");
  await expect(radio).toBeDisabled();
  await expect(page.getByText("Incorrect · 20 m")).toBeVisible();
  await page.getByText("Next question").click();
  await page.getByLabel("4", { exact: true }).check();
  await button.click();
  await expect(page.getByText("Correct · 4", { exact: true })).toBeVisible();
  await page.getByText("See results").click();
  await expect(page.getByText("Score 1 / 2")).toBeVisible();
  await page.getByText("Try again").click();
  await expect(button).toBeDisabled();
});
test("unknown set", async ({ request }) =>
  expect((await request.get("/practice/other")).status()).toBe(404));
