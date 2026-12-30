import { test, expect, type Locator, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { signup } from "./account";

// Screenshot baselines for every Stitch screen the web applies in full, at
// the phone width of the Stitch export, at portrait (768 px) and landscape
// (1024 px) tablet widths, and at the 1280 px desktop width where the Learn
// Contents sidebar appears. The five screens first applied in full are also
// captured in both themes: the default (dark) baselines keep their names and
// the light theme, set the way /settings/display stores it, adds "-light".
const widths = {
  mobile: { width: 390, height: 884 },
  tablet: { width: 768, height: 1024 },
  "tablet-landscape": { width: 1024, height: 768 },
  desktop: { width: 1280, height: 800 },
};

// Each setup opens the screen with stable data and returns the parts that
// change between runs, which the comparison masks.
type Setup = (page: Page) => Promise<Locator[]>;
const seeded = (page: Page) =>
  page.addInitScript(() =>
    localStorage.setItem("jee.practice.v1.physics", "[1,0]"),
  );
const screens: Record<string, Setup> = {
  // The Today greeting follows the hour, so the clock is fixed to 19:00 IST.
  "/dashboard": async (page) => {
    await seeded(page);
    await page.clock.setFixedTime(new Date("2026-01-15T19:00:00+05:30"));
    await page.goto("/dashboard");
    await expect(
      page.getByRole("heading", { name: "Good evening", level: 2 }),
    ).toBeVisible();
    return [];
  },
  "/library": async (page) => {
    await seeded(page);
    await page.goto("/library");
    await expect(page.getByText("2 questions · 1 solved")).toBeVisible();
    return [];
  },
  "/learn": async (page) => {
    await page.goto("/learn");
    await expect(
      page.getByRole("heading", { name: "1. First derivative test", level: 2 }),
    ).toBeVisible();
    await expect(page.locator("main math").first()).toBeAttached();
    return [];
  },
  "/assessment": async (page) => {
    await seeded(page);
    await page.goto("/assessment");
    await expect(
      page.getByText("Chapter test: Motion & energy · 1/2"),
    ).toBeVisible();
    return [];
  },
  "/settings": async (page) => {
    const email = await signup(page);
    await page.goto("/settings");
    await expect(
      page.getByRole("heading", { name: "Account", level: 1 }),
    ).toBeVisible();
    // The account email is random, so its text and initials are masked.
    return [
      page.getByText(email),
      page.locator('section[aria-labelledby="profile-email"] > span'),
    ];
  },
  "/review": async (page) => {
    await seeded(page);
    await page.goto("/review");
    await expect(
      page.getByRole("heading", { name: "1 question due · ~1 min" }),
    ).toBeVisible();
    return [];
  },
  // The reference shows the card with its answer and the four grades.
  "/review/session": async (page) => {
    await seeded(page);
    await page.goto("/review/session");
    await page.getByRole("button", { name: "Show answer" }).click();
    await expect(
      page.getByRole("button", { name: "Easy, next in 4 days" }),
    ).toBeVisible();
    return [];
  },
};

type Theme = "dark" | "light";
const themed = ["/library", "/learn", "/assessment", "/settings", "/review"];
// tokens.json: bg is #0F1115 in dark and #FAF8F3 in light.
const background: Record<Theme, string> = {
  dark: "rgb(15, 17, 21)",
  light: "rgb(250, 248, 243)",
};

test("covers every screen applied.md marks as applied on the web", () => {
  const applied = readFileSync("design-system/applied.md", "utf8")
    .split("\n")
    .filter((line) => /^\| \d+ /.test(line))
    .map((line) => line.split("|").map((cell) => cell.trim()))
    .filter((cells) => cells[6] === "Applied")
    .map((cells) => cells[5].match(/^`(\/[^`]*)`/)?.[1]);
  expect(applied).toHaveLength(7);
  expect(applied.sort()).toEqual(Object.keys(screens).sort());
  for (const route of themed) expect(applied).toContain(route);
});

for (const [size, viewport] of Object.entries(widths)) {
  test.describe(size, () => {
    test.use({ viewport, timezoneId: "Asia/Kolkata" });
    for (const [route, setup] of Object.entries(screens)) {
      const themes: Theme[] = themed.includes(route)
        ? ["dark", "light"]
        : ["dark"];
      for (const theme of themes) {
        const suffix = theme === "light" ? " light" : "";
        test(
          "Stitch " + size + " layout " + route + suffix,
          async ({ page }) => {
            if (theme === "light")
              await page.addInitScript(() =>
                localStorage.setItem("jee.display.v1", '{"theme":"light"}'),
              );
            const mask = await setup(page);
            // A light capture that is still dark would pass as a new baseline.
            await expect(page.locator("html")).toHaveAttribute(
              "data-theme",
              theme,
            );
            await expect(page.locator("body")).toHaveCSS(
              "background-color",
              background[theme],
            );
            await page.mouse.move(0, 0);
            await page.evaluate(() => document.fonts.ready);
            // A full-page capture paints fixed bars (study nav, lesson actions)
            // where they sit in the first viewport, over the middle of a long
            // page. Growing the viewport to the page height keeps them at the
            // bottom, as a student sees them after scrolling to the end.
            // No screen may scroll sideways at any of the widths.
            expect(
              await page.evaluate(() => document.documentElement.scrollWidth),
            ).toBeLessThanOrEqual(viewport.width);
            const height = await page.evaluate(
              () => document.documentElement.scrollHeight,
            );
            await page.setViewportSize({
              width: viewport.width,
              height: Math.max(viewport.height, height),
            });
            await expect(page).toHaveScreenshot(
              route.slice(1).replaceAll("/", "-") +
                "-" +
                size +
                (theme === "light" ? "-light" : "") +
                ".png",
              { fullPage: true, mask, maxDiffPixelRatio: 0.002 },
            );
          },
        );
      }
    }
  });
}
