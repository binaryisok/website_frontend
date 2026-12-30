import { test, expect, type Locator } from "@playwright/test";

// The empty-state illustrations are decorative single-colour line art whose
// stroke resolves to the text-3 token (design-system.md, Iconography).
async function expectIllustration(scope: Locator, name: string) {
  const art = scope.locator(`svg[data-illustration="${name}"]`);
  await expect(art).toBeVisible();
  await expect(art).toHaveAttribute("aria-hidden", "true");
  const colours = await art.evaluate((svg) => {
    const root = getComputedStyle(document.documentElement);
    const probe = document.createElement("i");
    probe.style.color = root.getPropertyValue("--color-text-3");
    document.body.append(probe);
    const token = getComputedStyle(probe).color;
    probe.remove();
    const path = svg.querySelector("path")!;
    return {
      color: getComputedStyle(svg).color === token,
      stroke: getComputedStyle(path).stroke === token,
    };
  });
  expect(colours).toEqual({ color: true, stroke: true });
}

test("library tabs and an empty search show their illustrations", async ({
  page,
}) => {
  await page.goto("/library");
  await page.getByRole("tab", { name: "Bookmarks" }).click();
  const bookmarks = page.getByRole("tabpanel", { name: "Bookmarks" });
  await expect(
    bookmarks.getByRole("heading", { name: "No bookmarks yet", level: 2 }),
  ).toBeVisible();
  await expectIllustration(bookmarks, "bookmarks");

  await page.getByRole("tab", { name: "Notes" }).click();
  const notes = page.getByRole("tabpanel", { name: "Notes" });
  await expect(
    notes.getByRole("heading", { name: "No notes yet", level: 2 }),
  ).toBeVisible();
  await expectIllustration(notes, "notes");

  await page.getByRole("tab", { name: "Collections" }).click();
  await page.getByRole("button", { name: "Search library" }).click();
  await page.getByLabel("Search collections").fill("organic");
  const collections = page.getByRole("tabpanel", { name: "Collections" });
  await expect(
    collections.getByRole("heading", { name: "No matching collections" }),
  ).toBeVisible();
  await expectIllustration(collections, "search");
});

test("review shows the empty and caught-up illustrations", async ({ page }) => {
  await page.goto("/review");
  const due = page.locator('section[aria-labelledby="review-due"]');
  await expect(
    due.getByRole("heading", { name: "Nothing to review yet" }),
  ).toBeVisible();
  await expectIllustration(due, "review-empty");

  await page.evaluate(() =>
    localStorage.setItem("jee.practice.v1.physics", "[1,2]"),
  );
  await page.reload();
  await expect(
    due.getByRole("heading", { name: "All caught up" }),
  ).toBeVisible();
  await expectIllustration(due, "review-done");
  await expect(due.locator("svg[data-illustration]")).toHaveCount(1);
});

test("illustrations stay out of screens that have content", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("jee.practice.v1.physics", "[1,0]"),
  );
  await page.goto("/review");
  await expect(
    page.getByRole("heading", { name: "1 question due · ~1 min" }),
  ).toBeVisible();
  await expect(page.locator("svg[data-illustration]")).toHaveCount(0);
  await page.goto("/library");
  await expect(page.getByText("2 questions · 1 solved")).toBeVisible();
  await expect(page.locator("svg[data-illustration]")).toHaveCount(0);
  await page.goto("/learn");
  await expect(
    page.getByRole("heading", { name: "1. First derivative test", level: 2 }),
  ).toBeVisible();
  await expect(page.locator("svg[data-illustration]")).toHaveCount(0);
});
