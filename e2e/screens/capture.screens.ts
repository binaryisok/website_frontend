import { test, expect } from "@playwright/test";
import { signup } from "../account";
import { out, screens, widths } from "./screens";

// Writes docs/screenshots/web/<width>/<file>.png for every screen. Run it
// through `npm run screenshots`, which also writes the README.
test("capture every screen", async ({ page }, info) => {
  test.setTimeout(10 * 60_000);
  const width = widths.find((w) => w.dir === info.project.name);
  if (!width) throw new Error("unknown project " + info.project.name);
  const ordered = [
    ...screens.filter((s) => s.signedOut),
    ...screens.filter((s) => !s.signedOut),
  ];
  let signedIn = false;
  for (const screen of ordered) {
    if (!screen.signedOut && !signedIn) {
      await signup(page);
      signedIn = true;
    }
    const response = await page.goto(screen.path);
    expect(response?.status(), screen.path).toBe(
      screen.route === "not-found" ? 404 : 200,
    );
    // Pages that check the session or load data settle within a few seconds;
    // a long-lived request must not stall the capture.
    await page
      .waitForLoadState("networkidle", { timeout: 10_000 })
      .catch(() => {});
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.fonts.ready);
    // A full-page capture paints the fixed study bar where it sits in the
    // first viewport, across the middle of a long page. Growing the viewport
    // to the page height keeps it at the bottom, as e2e/applied.spec.ts does.
    const height = await page.evaluate(
      () => document.documentElement.scrollHeight,
    );
    await page.setViewportSize({
      width: width.width,
      height: Math.max(width.height, height),
    });
    await page.screenshot({
      path: `${out}/${width.dir}/${screen.file}.png`,
      fullPage: true,
      animations: "disabled",
      caret: "hide",
    });
    await page.setViewportSize({ width: width.width, height: width.height });
  }
});
