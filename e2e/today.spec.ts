import { test, expect, type Page } from "@playwright/test";

// The greeting follows the browser's hour, so the clock and zone are fixed.
test.use({ timezoneId: "Asia/Kolkata" });
const evening = (page: Page) =>
  page.clock.setFixedTime(new Date("2026-01-15T19:00:00+05:30"));
const seed = (page: Page) =>
  page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return;
    localStorage.setItem("jee.practice.v1.physics", "[1,0]");
    localStorage.setItem("jee.practice.v1.chemistry", "[1,1]");
    localStorage.setItem("jee.learn.v1.maxima-minima", "1");
    sessionStorage.setItem("seeded", "1");
  });

test("today follows the Stitch home screen with stored progress", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 884 });
  await evening(page);
  await seed(page);
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Today", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Good evening", level: 2 }),
  ).toBeVisible();
  await expect(page.locator(".chip", { hasText: "JEE Main" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Today", exact: true }),
  ).toHaveAttribute("aria-current", "page");

  const learning = page.getByRole("link", {
    name: "Continue learning: Maxima and Minima, 67% read",
  });
  await expect(learning).toContainText("Mathematics");
  await expect(learning).toContainText("Chapter progress");

  const due = page.getByRole("region", { name: "Flashcards due" });
  await expect(due).toContainText("3 due · ~3 min");
  await expect(due.getByRole("link", { name: "Start review" })).toHaveAttribute(
    "href",
    "/review/session",
  );

  const plan = page.getByRole("region", { name: "Today’s plan" });
  await expect(plan.getByRole("link")).toHaveText([
    "PYQ practice",
    "Lesson: Maxima and Minima, to do",
    "Practice: 2 questions on Roots & derivatives, to do",
    "Review: 3 missed questions, to do",
  ]);

  const mastery = page.getByRole("region", { name: "Subject mastery" });
  await expect(mastery).toContainText(/50%\s*Physics/);
  await expect(mastery).toContainText(/0%\s*Chemistry/);
  await expect(mastery).toContainText(/—\s*Mathematics/);

  // Colours resolve to the design tokens.
  const tokens = await page.evaluate(() => {
    const css = getComputedStyle(document.documentElement);
    return ["--color-primary", "--color-on-primary", "--color-surface"].map(
      (name) => css.getPropertyValue(name).trim(),
    );
  });
  const button = due.getByRole("link", { name: "Start review" });
  const toRgb = (hex: string) =>
    "rgb(" +
    [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ") +
    ")";
  await expect(button).toHaveCSS("background-color", toRgb(tokens[0]));
  await expect(button).toHaveCSS("color", toRgb(tokens[1]));
  await expect(due).toHaveCSS("background-color", toRgb(tokens[2]));

  await plan.getByRole("link", { name: /^Practice:/ }).click();
  await expect(page).toHaveURL(/\/practice\/mathematics$/);
  await page.goBack();
  await learning.click();
  await expect(page).toHaveURL(/\/learn$/);
  await page.goBack();
  await button.click();
  await expect(page).toHaveURL(/\/review\/session$/);
});

test("the first day asks the student to build a plan", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 884 });
  await page.clock.setFixedTime(new Date("2026-01-15T08:00:00+05:30"));
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Good morning", level: 2 }),
  ).toBeVisible();
  const empty = page.getByRole("region", { name: "Build your plan" });
  await expect(empty).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Flashcards due" }),
  ).toHaveCount(0);
  await expect(
    empty.getByRole("link", { name: "Practise a set" }),
  ).toHaveAttribute("href", "/practice/physics");
  await empty.getByRole("link", { name: "Start Maxima and Minima" }).click();
  await expect(page).toHaveURL(/\/learn$/);
});

test("caught-up reviews open the review home", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("jee.practice.v1.physics", "[1,2]"),
  );
  await page.goto("/dashboard");
  const due = page.getByRole("region", { name: "Flashcards due" });
  await expect(due).toContainText("All caught up");
  await expect(due.getByRole("link", { name: "Open review" })).toHaveAttribute(
    "href",
    "/review",
  );
});

test("desktop shows plan and continue on the left, reviews and mastery on the right", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await seed(page);
  await page.goto("/dashboard");
  const box = async (name: string, role: "link" | "region") =>
    (await page.getByRole(role, { name }).boundingBox())!;
  const learning = await box(
    "Continue learning: Maxima and Minima, 67% read",
    "link",
  );
  const plan = await box("Today’s plan", "region");
  const due = await box("Flashcards due", "region");
  const mastery = await box("Subject mastery", "region");
  expect(plan.x).toBe(learning.x);
  expect(plan.y).toBeGreaterThan(learning.y);
  expect(due.x).toBeGreaterThan(learning.x + learning.width - 1);
  expect(due.y).toBe(learning.y);
  expect(mastery.x).toBe(due.x);
  expect(mastery.y).toBeGreaterThan(due.y);
  // Cards in a row share a height, so both columns keep the same gap.
  expect(due.height).toBe(learning.height);
  expect(mastery.height).toBe(plan.height);
  expect(mastery.y - (due.y + due.height)).toBe(16);
  expect(plan.y - (learning.y + learning.height)).toBe(16);
});

test("today renders without stored data when storage is denied", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("denied", "SecurityError");
      },
    });
  });
  await page.goto("/dashboard");
  await expect(
    page.getByRole("region", { name: "Build your plan" }),
  ).toBeVisible();
});
