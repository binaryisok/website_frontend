import { test, expect } from "@playwright/test";
test.use({ viewport: { width: 390, height: 884 } });

test("library shows collections with local progress, tabs and search", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("jee.practice.v1.physics", "[1,0]"),
  );
  await page.goto("/");
  await page.getByRole("link", { name: "Library", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Library", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Practice", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  const collections = page.getByRole("tab", { name: "Collections" });
  await expect(collections).toHaveAttribute("aria-selected", "true");
  const panel = page.getByRole("tabpanel", { name: "Collections" });
  const cards = panel.getByRole("article");
  await expect(cards).toHaveCount(5);
  await expect(panel.getByText("2 questions · 1 solved")).toBeVisible();
  await expect(
    panel.getByRole("progressbar", { name: "Motion & energy solved" }),
  ).toHaveAttribute("aria-valuenow", "1");
  const missed = cards.filter({ hasText: "Missed questions" });
  await expect(missed.getByText("Physics", { exact: true })).toBeVisible();
  await expect(missed.getByText("1 question", { exact: true })).toBeVisible();

  // The design's colours resolve to the shared token variables.
  const styles = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const card = getComputedStyle(document.querySelector("article")!);
    const tab = getComputedStyle(
      document.querySelector('[role="tab"][aria-selected="true"]')!,
    );
    const color = (name: string) => {
      const probe = document.createElement("i");
      probe.style.color = root.getPropertyValue(name);
      document.body.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    };
    return {
      card: card.backgroundColor === color("--color-surface"),
      border: card.borderTopColor === color("--color-border-strong"),
      tab: tab.color === color("--color-primary"),
    };
  });
  expect(styles).toEqual({ card: true, border: true, tab: true });

  await page.getByRole("button", { name: "Search library" }).click();
  const field = page.getByRole("searchbox", { name: "Search collections" });
  await expect(field).toBeFocused();
  // The search field has a leading icon and a primary border while focused.
  const search = await field.evaluate((node) => {
    const root = getComputedStyle(document.documentElement);
    const box = node.parentElement!;
    const probe = document.createElement("i");
    probe.style.color = root.getPropertyValue("--color-primary");
    document.body.append(probe);
    const primary = getComputedStyle(probe).color;
    probe.remove();
    return {
      icon: box.firstElementChild?.tagName.toLowerCase(),
      border: getComputedStyle(box).borderTopColor === primary,
    };
  });
  expect(search).toEqual({ icon: "svg", border: true });
  await field.fill("chem");
  await expect(cards).toHaveCount(1);
  await field.fill("organic");
  await expect(
    panel.getByText(/^No collections match “organic”\. Try a shorter search/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Search library" }).click();
  await expect(cards).toHaveCount(5);

  await collections.focus();
  await page.keyboard.press("ArrowRight");
  const notes = page.getByRole("tab", { name: "Notes" });
  await expect(notes).toBeFocused();
  await expect(notes).toHaveAttribute("aria-selected", "true");
  await expect(
    page.getByRole("tabpanel", { name: "Notes" }).getByText(/not available/),
  ).toBeVisible();
  await page.keyboard.press("Home");
  await expect(
    page
      .getByRole("tabpanel", { name: "Bookmarks" })
      .getByText(/not available/),
  ).toBeVisible();

  await page.getByRole("tab", { name: "Collections" }).click();
  await page.getByRole("link", { name: "Practice Motion & energy" }).click();
  await expect(page).toHaveURL(/\/practice\/physics$/);
});

test("library still lists collections when storage is denied", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw Error("denied");
      },
    }),
  );
  await page.goto("/library");
  await expect(
    page.getByRole("alert").filter({ hasText: "Browser storage unavailable" }),
  ).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(4);
  await expect(page.getByRole("progressbar")).toHaveCount(0);
});
