import { test, expect } from "@playwright/test";

// The shared config blocks service workers so request mocks in other specs
// stay reliable; this spec exercises the real worker.
test.use({ serviceWorkers: "allow" });

test("an offline navigation shows the cached offline page, then recovers", async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((resolve) =>
        navigator.serviceWorker.addEventListener("controllerchange", resolve, {
          once: true,
        }),
      );
  });

  await context.setOffline(true);
  await page.goto("/library");
  await expect(
    page.getByRole("heading", { name: "You are offline" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/library$/);
  await expect(page).toHaveTitle("Offline · JEE Practice");
  // The stylesheet came from the shell cache: the button uses the primary token.
  const retry = page.getByRole("link", { name: "Try again" });
  const background = await retry.evaluate((el) => {
    const probe = document.createElement("span");
    probe.className = "bg-primary";
    document.body.append(probe);
    const expected = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return { actual: getComputedStyle(el).backgroundColor, expected };
  });
  expect(background.actual).not.toBe("rgba(0, 0, 0, 0)");
  expect(background.actual).toBe(background.expected);

  await context.setOffline(false);
  await retry.click();
  await expect(page).toHaveURL(/\/library$/);
  await expect(
    page.getByRole("heading", { name: "Library", exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("the worker never stores page HTML", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.goto("/library");
  const cached = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys())
      for (const request of await (await caches.open(name)).keys())
        urls.push(new URL(request.url).pathname);
    return urls;
  });
  expect(cached).toContain("/offline");
  for (const path of cached)
    expect(path === "/offline" || path.startsWith("/_next/static/")).toBe(true);
});
