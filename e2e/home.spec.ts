import { test, expect, type Page } from "@playwright/test";
import { tools } from "../lib/home";

test("home and health", async ({ page, request }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "JEE Practice", exact: true }),
  ).toBeVisible();
  expect(await (await request.get("/health")).json()).toEqual({ status: "ok" });
  // tests/container.sh checks the served page for this exact tag.
  expect(await (await request.get("/")).text()).toContain(
    "<h1>JEE Practice</h1>",
  );
});

// Resolves a colour token the way the page paints it.
const token = (page: Page, name: string) =>
  page.evaluate((name) => {
    const probe = document.createElement("i");
    probe.style.color = `var(--color-${name})`;
    document.body.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, name);

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test(`the study desk has the app shell and a landing state at ${viewport.width} px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");

    // Branding: the mark and the product name lead the page.
    const header = page.getByRole("banner");
    await expect(header.locator("svg")).toBeVisible();
    await expect(
      header.getByRole("heading", { level: 1, name: "JEE Practice" }),
    ).toBeVisible();
    const account = header.getByRole("navigation", { name: "Account" });
    await expect(
      account.getByRole("link", { name: "Sign in" }),
    ).toHaveAttribute("href", "/auth");
    await expect(
      account.getByRole("link", { name: "Create account" }),
    ).toHaveAttribute("href", "/auth?mode=register");

    // Landing state: a headline and two next steps on a token surface.
    const intro = page.getByRole("region", {
      name: "Practise for JEE, one question at a time",
    });
    await expect(intro).toBeVisible();
    await expect(intro).toHaveCSS(
      "background-color",
      await token(page, "surface-2"),
    );
    const start = intro.getByRole("link", { name: "Plan today" });
    await expect(start).toHaveAttribute("href", "/dashboard");
    await expect(start).toHaveCSS(
      "background-color",
      await token(page, "primary"),
    );
    await expect(start).toHaveCSS("color", await token(page, "on-primary"));
    await expect(
      intro.getByRole("link", { name: "Ask the tutor" }),
    ).toHaveAttribute("href", "/tutor");

    const sets = page.getByRole("region", { name: "Quick sets" });
    await expect(sets.getByRole("link")).toHaveCount(3);
    for (const subject of ["physics", "chemistry", "mathematics"])
      await expect(
        sets.locator(`a[href="/practice/${subject}"]`),
      ).toBeVisible();

    const list = page.getByRole("region", { name: "Study tools" });
    for (const tool of tools) {
      const link = list.getByRole("link", { name: tool.label, exact: true });
      await expect(link).toHaveAttribute("href", tool.href);
      await expect(link).toHaveAccessibleDescription(tool.about);
    }

    // The shell: the study bar with no tab current, and the footer.
    const nav = page.getByRole("navigation", { name: "Study" });
    await expect(nav.getByRole("link")).toHaveText([
      "Today",
      "Learn",
      "Tutor",
      "Practice",
      "Review",
    ]);
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(0);
    const footer = page.getByRole("contentinfo");
    for (const name of [
      "Account settings",
      "Display settings",
      "Retention notice",
    ])
      await expect(footer.getByRole("link", { name })).toBeVisible();

    // Nothing scrolls sideways.
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(viewport.width);
  });
}

test("the command palette opens from the study desk", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Control+k");
  await expect(
    page.getByRole("dialog", { name: "Command palette" }),
  ).toBeVisible();
});
