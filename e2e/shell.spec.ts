import { test, expect, type Page } from "@playwright/test";
test.use({ viewport: { width: 390, height: 884 } });

// A property on the shell's dialog survives only if the root layout, and the
// shell with it, stayed mounted through the navigation.
const mark = (page: Page) =>
  page.evaluate(() => {
    (
      document.querySelector("dialog.palette") as unknown as Record<
        string,
        boolean
      >
    ).__kept = true;
  });
const kept = (page: Page) =>
  page.evaluate(
    () =>
      (
        document.querySelector("dialog.palette") as unknown as Record<
          string,
          boolean
        > | null
      )?.__kept === true,
  );

test("Ctrl+K opens the palette, filters pages and opens one in the same shell", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await mark(page);
  const palette = page.getByRole("dialog", { name: "Command palette" });
  await expect(palette).toBeHidden();

  await page.keyboard.press("Control+k");
  await expect(palette).toBeVisible();
  const input = palette.getByRole("combobox", { name: "Go to page" });
  await expect(input).toBeFocused();
  await expect(input).toHaveAccessibleDescription(/Enter to open/);
  const options = palette.getByRole("option");
  await expect(options).toHaveCount(11);
  await expect(options.first()).toHaveAttribute("aria-selected", "true");

  // Down moves the active option, which the combobox points at.
  await page.keyboard.press("ArrowDown");
  await expect(options.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(input).toHaveAttribute(
    "aria-activedescendant",
    "palette-dashboard",
  );
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(options.last()).toHaveAttribute("aria-selected", "true");

  await input.fill("zzz");
  await expect(options).toHaveCount(0);
  await expect(palette.getByRole("status")).toHaveText(
    "No page matches “zzz”.",
  );

  await input.fill("lib");
  await expect(options).toHaveText(["LibraryG then B"]);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/library$/);
  await expect(
    page.getByRole("heading", { name: "Library", level: 1 }),
  ).toBeVisible();
  await expect(palette).toBeHidden();
  expect(await kept(page)).toBe(true);

  // Reopening starts with an empty query, and a click picks an option.
  await page.keyboard.press("Meta+k");
  await expect(input).toHaveValue("");
  await palette.getByRole("option", { name: /^Review/ }).click();
  await expect(page).toHaveURL(/\/review$/);
  expect(await kept(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("Escape and the backdrop close the palette and return focus", async ({
  page,
}) => {
  await page.goto("/library");
  await page.getByRole("button", { name: "Search library" }).click();
  const search = page.getByRole("searchbox", { name: "Search collections" });
  const palette = page.getByRole("dialog", { name: "Command palette" });
  await page.getByRole("tab", { name: "Collections" }).focus();
  await page.keyboard.press("?");
  await expect(palette).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(palette).toBeHidden();
  await expect(page.getByRole("tab", { name: "Collections" })).toBeFocused();

  // Ctrl+K works from inside a text field without typing into it.
  await search.focus();
  await page.keyboard.press("Control+k");
  await expect(palette).toBeVisible();
  await expect(search).toHaveValue("");
  await page.mouse.click(5, 5);
  await expect(palette).toBeHidden();
  await expect(page).toHaveURL(/\/library$/);
});

test("g then a letter opens a page, but not while typing", async ({ page }) => {
  await page.goto("/library");
  await mark(page);
  await page.getByRole("button", { name: "Search library" }).click();
  const search = page.getByRole("searchbox", { name: "Search collections" });
  await search.focus();
  await page.keyboard.type("gr");
  await expect(search).toHaveValue("gr");
  await expect(page).toHaveURL(/\/library$/);

  await page.getByRole("tab", { name: "Collections" }).focus();
  await page.keyboard.press("g");
  await page.keyboard.press("r");
  await expect(page).toHaveURL(/\/review$/);
  await expect(
    page.getByRole("heading", { name: "Review", level: 1 }),
  ).toBeVisible();
  expect(await kept(page)).toBe(true);

  // An unknown second key cancels the chord.
  await page.keyboard.press("g");
  await page.keyboard.press("x");
  await page.keyboard.press("l");
  await expect(page).toHaveURL(/\/review$/);
  await page.keyboard.press("g");
  await page.keyboard.press("l");
  await expect(page).toHaveURL(/\/learn$/);
  expect(await kept(page)).toBe(true);
});

test("the palette uses the surface and scrim tokens", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Control+k");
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
    const dialog = document.querySelector("dialog.palette")!;
    const selected = document.querySelector(
      '[role="option"][aria-selected="true"]',
    )!;
    return {
      surface: getComputedStyle(dialog).backgroundColor,
      backdrop: getComputedStyle(dialog, "::backdrop").backgroundColor,
      selected: getComputedStyle(selected).backgroundColor,
      want: {
        surface: color("--color-surface-2"),
        backdrop: color("--color-scrim"),
        selected: color("--color-primary"),
      },
    };
  });
  expect(styles.surface).toBe(styles.want.surface);
  expect(styles.backdrop).toBe(styles.want.backdrop);
  expect(styles.selected).toBe(styles.want.selected);
});
