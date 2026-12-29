import { test, expect, type Page } from "@playwright/test";
test.use({ viewport: { width: 390, height: 884 } });

// Holds the navigation (non-prefetch) RSC request for a path until released.
// Call before opening the first page; `prefetched` settles once the router has
// the path's loading state, as it does when a link scrolls into view.
async function holdNavigation(page: Page, path: string) {
  const prefetched = page.waitForResponse((response) => {
    const headers = response.request().headers();
    return (
      new URL(response.url()).pathname === path &&
      headers["next-router-prefetch"] === "1" &&
      !headers["next-router-segment-prefetch"]
    );
  });
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(
    (url) => url.pathname === path,
    async (route) => {
      const headers = route.request().headers();
      if (headers.rsc && !headers["next-router-prefetch"]) await released;
      await route.fallback();
    },
  );
  return { prefetched, release };
}

test("a slow page shows its skeleton, then the page", async ({ page }) => {
  const { prefetched, release } = await holdNavigation(page, "/review");
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Today", level: 1 }),
  ).toBeVisible();
  await prefetched;
  await page
    .getByRole("navigation", { name: "Study" })
    .getByRole("link", { name: "Review" })
    .click();
  const skeleton = page.locator("main.route-skeleton");
  await expect(skeleton).toBeVisible();
  await expect(skeleton).toHaveAttribute("aria-busy", "true");
  await expect(skeleton).toHaveAttribute("data-shape", "list");
  await expect(page.getByRole("status")).toHaveText("Loading Review…");
  // Placeholder bars are hidden from assistive technology and not focusable.
  await expect(
    skeleton.locator("[aria-hidden] .skeleton").first(),
  ).toBeVisible();
  const bar = await skeleton
    .locator(".skeleton")
    .first()
    .evaluate((el) => {
      const probe = document.createElement("i");
      probe.style.color = "var(--color-surface-2)";
      document.body.append(probe);
      const token = getComputedStyle(probe).color;
      probe.remove();
      return { fill: getComputedStyle(el).backgroundColor, token };
    });
  expect(bar.fill).toBe(bar.token);
  release();
  await expect(
    page.getByRole("heading", { name: "Review", level: 1 }),
  ).toBeVisible();
  await expect(skeleton).toHaveCount(0);
  await expect(page.locator("main")).toHaveCount(1);
});

test("the lesson skeleton has the reader shape", async ({ page }) => {
  const { prefetched, release } = await holdNavigation(page, "/learn");
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Today", level: 1 }),
  ).toBeVisible();
  await prefetched;
  await page
    .getByRole("navigation", { name: "Study" })
    .getByRole("link", { name: "Learn" })
    .click();
  await expect(page.locator("main.route-skeleton")).toHaveAttribute(
    "data-shape",
    "reader",
  );
  await expect(page.getByRole("status")).toHaveText("Loading Lesson…");
  release();
  await expect(page.locator("main.route-skeleton")).toHaveCount(0);
});

test("a page that fails to download shows the error boundary and recovers on reload", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Today", level: 1 }),
  ).toBeVisible();
  // Code for pages not opened yet can no longer be fetched, as after a deploy.
  await page.route("**/_next/static/chunks/**", (route) => route.abort());
  await page
    .getByRole("navigation", { name: "Study" })
    .getByRole("link", { name: "Review" })
    .click();
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText("Review could not load");
  await expect(heading).toBeFocused();
  await expect(page.getByText(/did not download/)).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Go to the study desk" }),
  ).toHaveAttribute("href", "/");
  await page.unroute("**/_next/static/chunks/**");
  await page.getByRole("button", { name: "Reload page" }).click();
  await expect(
    page.getByRole("heading", { name: "Review", level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Reload page" })).toHaveCount(
    0,
  );
});

test("the error boundary's study desk link loads the home page in full", async ({
  page,
}) => {
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Today", level: 1 }),
  ).toBeVisible();
  await page.route("**/_next/static/chunks/**", (route) => route.abort());
  await page
    .getByRole("navigation", { name: "Study" })
    .getByRole("link", { name: "Review" })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Review could not load",
  );
  await page.unroute("**/_next/static/chunks/**");
  const documentLoad = page.waitForRequest(
    (request) =>
      request.resourceType() === "document" &&
      new URL(request.url()).pathname === "/",
  );
  await page.getByRole("link", { name: "Go to the study desk" }).click();
  await documentLoad;
  await expect(
    page.getByRole("heading", { name: "JEE Practice", exact: true }),
  ).toBeVisible();
});

test("unknown practice sets and shares still answer 404", async ({
  request,
}) => {
  expect((await request.get("/practice/other")).status()).toBe(404);
  expect((await request.get("/share?math2024q2=9")).status()).toBe(404);
});
