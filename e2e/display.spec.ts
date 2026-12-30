import { test, expect, type Page } from "@playwright/test";

const root = (page: Page) =>
  page.evaluate(() => ({ ...document.documentElement.dataset }));
const background = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const DARK_BG = "rgb(15, 17, 21)";
const LIGHT_BG = "rgb(250, 248, 243)";

// The inline preference script must run under the nonce CSP, with no
// console report of a blocked script and no page error.
const problems = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const found: string[] = [];
  problems.set(page, found);
  page.on("console", (message) => {
    if (/Content Security Policy/i.test(message.text()))
      found.push(message.text());
  });
  page.on("pageerror", (error) => found.push(error.message));
});
test.afterEach(({ page }) => {
  expect(problems.get(page)).toEqual([]);
});

test("theme choice applies at once and survives a reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await page.getByRole("link", { name: "Display settings" }).click();
  await expect(page).toHaveURL(/\/settings\/display$/);
  await expect(
    page.getByRole("heading", { name: "Display", level: 1 }),
  ).toBeVisible();
  const theme = page.getByRole("group", { name: "Theme" });
  await expect(
    theme.getByRole("radio", { name: "Dark", exact: true }),
  ).toBeChecked();
  await expect(
    page
      .getByRole("group", { name: "Text size" })
      .getByRole("radio", { name: "Default", exact: true }),
  ).toBeChecked();
  await expect(
    page
      .getByRole("group", { name: "Motion" })
      .getByRole("radio", { name: "Match device", exact: true }),
  ).toBeChecked();
  expect(await root(page)).toEqual({ theme: "dark" });
  expect(await background(page)).toBe(DARK_BG);

  await theme.getByRole("radio", { name: "Light", exact: true }).check();
  await expect(page.getByRole("status")).toHaveText("Saved in this browser.");
  expect(await root(page)).toEqual({ theme: "light" });
  await expect.poll(() => background(page)).toBe(LIGHT_BG);

  // The layout script sets the theme before the page hydrates, on every page.
  await page.goto("/library");
  expect(await root(page)).toEqual({ theme: "light" });
  await page.goto("/settings/display");
  await expect(
    theme.getByRole("radio", { name: "Light", exact: true }),
  ).toBeChecked();
  expect(await background(page)).toBe(LIGHT_BG);
});

test("Match device follows the device theme while the page is open", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/settings/display");
  await page
    .getByRole("group", { name: "Theme" })
    .getByRole("radio", { name: "Match device", exact: true })
    .check();
  await expect.poll(() => root(page)).toEqual({ theme: "light" });
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => root(page)).toEqual({ theme: "dark" });
  await expect.poll(() => background(page)).toBe(DARK_BG);
  await page.emulateMedia({ colorScheme: "light" });
  await page.reload();
  expect(await root(page)).toEqual({ theme: "light" });
});

test("text size scales token and rem text", async ({ page }) => {
  await page.goto("/settings/display");
  const size = () =>
    page.evaluate(() => ({
      title: parseFloat(
        getComputedStyle(document.querySelector("h1")!).fontSize,
      ),
      root: parseFloat(getComputedStyle(document.documentElement).fontSize),
    }));
  const base = await size();
  expect(base.root).toBe(16);
  const group = page.getByRole("group", { name: "Text size" });
  for (const [name, scale] of [
    ["Larger", 1.25],
    ["Large", 1.125],
  ] as const) {
    await group.getByRole("radio", { name, exact: true }).check();
    await expect
      .poll(size)
      .toEqual({ title: base.title * scale, root: 16 * scale });
  }
  await page.reload();
  await expect(
    group.getByRole("radio", { name: "Large", exact: true }),
  ).toBeChecked();
  expect(await size()).toEqual({
    title: base.title * 1.125,
    root: 16 * 1.125,
  });
  await group.getByRole("radio", { name: "Default", exact: true }).check();
  await expect.poll(size).toEqual(base);
  expect(await root(page)).toEqual({ theme: "dark" });
});

test("Reduce motion applies the reduced-motion rules without the device setting", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/settings/display");
  const motion = () =>
    page.evaluate(() => {
      const bar = document.createElement("div");
      bar.className = "skeleton";
      document.body.append(bar);
      const loop = getComputedStyle(bar).animationIterationCount;
      bar.remove();
      const link = getComputedStyle(document.querySelector("header a")!);
      return { loop, transition: link.transitionProperty };
    });
  expect(await motion()).toEqual({
    loop: "infinite",
    transition:
      "color, background-color, border-color, text-decoration-color, box-shadow, opacity",
  });
  await page
    .getByRole("group", { name: "Motion" })
    .getByRole("radio", { name: "Reduce motion", exact: true })
    .check();
  const reduced = {
    loop: "1",
    transition: "opacity, color, background-color, border-color",
  };
  await expect.poll(motion).toEqual(reduced);
  expect(await root(page)).toEqual({ theme: "dark", motion: "reduce" });
  await page.reload();
  expect(await motion()).toEqual(reduced);
});

test("a blocked storage keeps the choice until reload and says so", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    };
  });
  await page.goto("/settings/display");
  await page
    .getByRole("group", { name: "Theme" })
    .getByRole("radio", { name: "Light", exact: true })
    .check();
  await expect(page.getByRole("status")).toHaveText(
    "This browser could not save the setting, so it lasts until you reload the page.",
  );
  expect(await root(page)).toEqual({ theme: "light" });
  await page.reload();
  expect(await root(page)).toEqual({ theme: "dark" });
});
