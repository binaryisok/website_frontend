import { test, expect } from "@playwright/test";
test("home and health", async ({ page, request }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "JEE Practice", exact: true }),
  ).toBeVisible();
  expect(await (await request.get("/health")).json()).toEqual({ status: "ok" });
});
