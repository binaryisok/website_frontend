import { test, expect } from "@playwright/test";
test.use({ viewport: { width: 390, height: 884 } });

test("tests hub recommends weak areas and lists attempts, mocks and chapter tests", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("jee.practice.v1.physics", "[1,0]"),
  );
  await page.goto("/");
  await page.getByRole("link", { name: "Tests", exact: true }).click();
  await expect(page).toHaveURL(/\/assessment$/);
  await expect(
    page.getByRole("heading", { name: "Tests", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Practice", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  const recommended = page.getByRole("tab", { name: "Recommended" });
  await expect(recommended).toHaveAttribute("aria-selected", "true");
  const panel = page.getByRole("tabpanel", { name: "Recommended" });
  const card = panel.getByRole("article", { name: "Weak areas" });
  await expect(card.getByText("Recommended for you")).toBeVisible();
  await expect(
    card.getByText("1 question · Covering Motion & energy."),
  ).toBeVisible();
  await expect(card.getByText("Physics", { exact: true })).toBeVisible();
  await expect(
    panel.getByRole("heading", { name: "Recent attempts" }),
  ).toBeVisible();
  const rows = panel.getByRole("listitem");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Chapter test: Motion & energy · 1/2");

  // The design's colours resolve to the shared token variables.
  const styles = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const color = (name: string) => {
      const probe = document.createElement("i");
      probe.style.color = root.getPropertyValue(name);
      document.body.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    };
    const card = getComputedStyle(document.querySelector("article")!);
    const tab = getComputedStyle(
      document.querySelector('[role="tab"][aria-selected="true"]')!,
    );
    const start = getComputedStyle(
      document.querySelector('article a[aria-label^="Start"]')!,
    );
    const chip = getComputedStyle(document.querySelector("article .chip")!);
    return {
      card: card.backgroundColor === color("--color-surface"),
      border: card.borderTopColor === color("--color-border-strong"),
      tab: tab.color === color("--color-primary"),
      start: start.backgroundColor === color("--color-primary"),
      label: start.color === color("--color-on-primary"),
      chip: chip.color === color("--color-primary"),
    };
  });
  expect(styles).toEqual({
    card: true,
    border: true,
    tab: true,
    start: true,
    label: true,
    chip: true,
  });

  await recommended.focus();
  await page.keyboard.press("ArrowRight");
  const mocks = page.getByRole("tab", { name: "Mocks" });
  await expect(mocks).toBeFocused();
  await expect(
    page
      .getByRole("tabpanel", { name: "Mocks" })
      .getByRole("link", { name: "Start JEE Advanced 2024 · Paper 1" }),
  ).toHaveAttribute("href", "/pyq");
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("tabpanel", { name: "Chapter tests" }).getByRole("article"),
  ).toHaveCount(3);
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("tabpanel", { name: "Custom" }).getByText(/not available/),
  ).toBeVisible();
  await page.keyboard.press("End");
  const history = page.getByRole("tabpanel", { name: "History" });
  await expect(page.getByRole("tab", { name: "History" })).toBeFocused();
  await expect(history.getByRole("listitem")).toHaveCount(1);
  await page.keyboard.press("Home");
  await expect(recommended).toBeFocused();

  await page.getByRole("link", { name: "Start Weak areas" }).click();
  await expect(page).toHaveURL(/\/review$/);
});

test("tests hub shows an empty history and storage notice when storage is denied", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw Error("denied");
      },
    }),
  );
  await page.goto("/assessment");
  await expect(
    page.getByRole("alert").filter({ hasText: "Browser storage unavailable" }),
  ).toBeVisible();
  await expect(
    page.getByRole("article", { name: "Chapter tests to start" }),
  ).toBeVisible();
  await expect(page.getByText(/^No attempts yet/)).toBeVisible();
  await page
    .getByRole("link", { name: "Start Chapter tests to start" })
    .click();
  await expect(page).toHaveURL(/\/practice\/physics$/);
});
