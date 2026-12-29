import { test, expect } from "@playwright/test";

// The /design component gallery: every section renders in both themes, the
// light copy really switches the token variables, and the page matches a
// committed full-page screenshot at the phone and desktop widths used by
// e2e/applied.spec.ts.
const widths = {
  mobile: { width: 390, height: 884 },
  desktop: { width: 1280, height: 800 },
};
const sections = [
  "Colour",
  "Buttons",
  "Chips and status",
  "Cards",
  "Fields and options",
];

test("gallery shows each component section in the dark and light themes", async ({
  page,
}) => {
  await page.goto("/design");
  await expect(
    page.getByRole("heading", { name: "Design system", level: 1 }),
  ).toBeVisible();
  for (const name of [...sections, "Type", "Radius"])
    await expect(page.getByRole("heading", { name, level: 2 })).toBeVisible();
  for (const name of sections) {
    const dark = page.getByRole("group", { name: name + ", Dark theme" });
    const light = page.getByRole("group", { name: name + ", Light theme" });
    await expect(dark).toBeVisible();
    await expect(light).toBeVisible();
    // tokens.json: bg is #0F1115 in dark and #FAF8F3 in light.
    await expect(dark).toHaveCSS("background-color", "rgb(15, 17, 21)");
    await expect(light).toHaveCSS("background-color", "rgb(250, 248, 243)");
  }
  const colours = page.getByRole("group", { name: "Colour, Light theme" });
  await expect(colours.getByText("primary", { exact: true })).toBeVisible();
  await expect(colours.getByText("voice-listening")).toBeVisible();
  await expect(page.getByText("body · 16 / 26 · 400")).toBeVisible();
  const field = page
    .getByRole("group", { name: "Fields and options, Dark theme" })
    .getByLabel("Questions");
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(field).toHaveAccessibleDescription(
    "Enter a whole number from 1 to 50.",
  );
});

for (const [size, viewport] of Object.entries(widths)) {
  test.describe(size, () => {
    test.use({ viewport });
    test("gallery " + size + " screenshot", async ({ page }) => {
      await page.goto("/design");
      await expect(
        page.getByRole("heading", { name: "Fields and options", level: 2 }),
      ).toBeVisible();
      await page.mouse.move(0, 0);
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveScreenshot("design-" + size + ".png", {
        fullPage: true,
        maxDiffPixelRatio: 0.002,
      });
    });
  });
}
