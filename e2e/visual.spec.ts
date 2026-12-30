import { test, expect } from "@playwright/test";
import { signup } from "./account";
// The Today greeting follows the hour, so the clock and zone are fixed.
test.use({ viewport: { width: 390, height: 884 }, timezoneId: "Asia/Kolkata" });
for (const route of ["dashboard", "practice/physics", "tutor"]) {
  test("Stitch mobile layout /" + route, async ({ page }) => {
    if (route === "tutor") {
      await signup(page);
      await page.getByRole("button", { name: /ball is thrown/ }).click();
      await expect(page.getByRole("log").locator("math")).toHaveCount(1);
    } else {
      await page.addInitScript(() =>
        localStorage.setItem("jee.practice.v1.physics", "[1,0]"),
      );
      await page.clock.setFixedTime(new Date("2026-01-15T19:00:00+05:30"));
      await page.goto("/" + route);
      if (route === "dashboard")
        await expect(page.getByText("1 missed question")).toBeVisible();
      else await page.getByLabel("20 m", { exact: true }).check();
    }
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(route.split("/")[0] + ".png", {
      fullPage: true,
      maxDiffPixelRatio: 0.002,
    });
  });
}
