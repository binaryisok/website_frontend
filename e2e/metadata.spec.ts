import { test, expect, type Page } from "@playwright/test";

async function meta(page: Page, attribute: "name" | "property", key: string) {
  return page
    .locator(`head meta[${attribute}="${key}"]`)
    .getAttribute("content");
}

// Link previews and crawlers read the server HTML without running scripts.
test.use({ javaScriptEnabled: false });

const cases = [
  { path: "/", title: "JEE Practice", indexed: true },
  { path: "/library", title: "Library · JEE Practice", indexed: true },
  {
    path: "/practice/chemistry",
    title: "Chemistry practice · JEE Practice",
    indexed: true,
  },
  // A client page whose metadata comes from its layout.
  { path: "/pyq", title: "PYQ practice · JEE Practice", indexed: true },
  { path: "/tutor", title: "Tutor · JEE Practice", indexed: false },
  {
    path: "/share?math2024q2=1",
    title: "Shared practice result · JEE Practice",
    indexed: false,
  },
];

for (const { path, title, indexed } of cases)
  test(`${path} serves its title and Open Graph tags`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
    const description = await meta(page, "name", "description");
    expect(description?.length).toBeGreaterThanOrEqual(50);
    expect(await meta(page, "property", "og:title")).toBe(title);
    expect(await meta(page, "property", "og:description")).toBe(description);
    expect(await meta(page, "property", "og:type")).toBe("website");
    expect(await meta(page, "property", "og:site_name")).toBe("JEE Practice");
    expect(await meta(page, "name", "twitter:card")).toBe("summary");
    expect(await meta(page, "name", "twitter:title")).toBe(title);
    const robots = page.locator('head meta[name="robots"]');
    if (indexed) await expect(robots).toHaveCount(0);
    else await expect(robots).toHaveAttribute("content", "noindex, nofollow");
  });

test("unknown practice subjects get the site defaults and no URL", async ({
  page,
}) => {
  const response = await page.goto("/practice/history");
  expect(response?.status()).toBe(404);
  expect(await meta(page, "property", "og:title")).toBe("JEE Practice");
  await expect(page.locator('head meta[property="og:url"]')).toHaveCount(0);
  await expect(page.locator('head link[rel="canonical"]')).toHaveCount(0);
});

test.describe("client navigation", () => {
  test.use({ javaScriptEnabled: true });
  test("replaces the tags of the previous page", async ({ page }) => {
    await page.goto("/");
    await page.locator('a[href="/practice/physics"]').first().click();
    await expect(page).toHaveTitle("Physics practice · JEE Practice");
    await expect(
      page.locator('head meta[property="og:title"]'),
    ).toHaveAttribute("content", "Physics practice · JEE Practice");
    await expect(page.locator('head meta[name="description"]')).toHaveCount(1);
  });
});
