import { test, expect } from "@playwright/test";
import { signup } from "../account";
import { screens, widths } from "./screens";

// Writes docs/screenshots/<width>/<file>.png for every screen. Run it through
// `npx tsx scripts/screenshots.ts`, which also writes the README.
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
    await page.screenshot({
      path: `docs/screenshots/${width.dir}/${screen.file}.png`,
      fullPage: true,
      animations: "disabled",
      caret: "hide",
    });
  }
});
