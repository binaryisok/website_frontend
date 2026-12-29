import { test, expect, chromium } from "@playwright/test";
import { signup } from "./account";
import { sets } from "../lib/questions";
test("tutor fetches KaTeX only when an answer has a formula", async ({
  page,
}) => {
  const scripts: Promise<string>[] = [];
  page.on("response", (response) => {
    if (response.url().includes("/_next/static/chunks/"))
      scripts.push(response.text().catch(() => ""));
  });
  async function katexChunks() {
    const bodies = await Promise.all(scripts);
    return bodies.filter((body) => body.includes("KaTeX parse error")).length;
  }
  await signup(page);
  await page.goto("/tutor");
  await expect(
    page.getByRole("button", { name: /ball is thrown/ }),
  ).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(await katexChunks()).toBe(0);
  // The page renders the prompts on the server; answers stay out of the JS.
  const bodies = await Promise.all(scripts);
  for (const { questions } of Object.values(sets))
    for (const { solution } of questions)
      expect(bodies.some((body) => body.includes(solution))).toBe(false);
  await page.getByRole("button", { name: /ball is thrown/ }).click();
  await expect(page.getByRole("log").locator("math")).toHaveCount(1);
  expect(await katexChunks()).toBe(1);
});

test("Lighthouse budgets for dashboard and authenticated tutor", async ({
  baseURL,
}) => {
  test.setTimeout(150000);
  const { default: lighthouse } = await import("lighthouse");
  const port = 9327;
  const context = await chromium.launchPersistentContext("", {
    executablePath: process.env.CHROMIUM_PATH,
    args: ["--remote-debugging-port=" + port],
    baseURL,
  });
  try {
    const page = await context.newPage();
    await signup(page);
    const cdp = await context.newCDPSession(page);
    for (const route of ["/dashboard", "/tutor"]) {
      await cdp.send("Network.clearBrowserCache");
      const url = baseURL + route;
      const report = await lighthouse(url, {
        port,
        onlyCategories: ["performance"],
        disableStorageReset: true,
        logLevel: "error",
      });
      if (!report) throw Error("Missing Lighthouse report");
      const { lhr } = report;
      expect(lhr.runtimeError).toBeUndefined();
      expect(lhr.finalDisplayedUrl).toBe(url);
      const score = lhr.categories.performance.score;
      const bytes = lhr.audits["total-byte-weight"].numericValue;
      console.log(route, { score, bytes });
      expect.soft(score).toBeGreaterThanOrEqual(0.75);
      expect.soft(bytes).toBeLessThanOrEqual(750000);
    }
  } finally {
    await context.close();
  }
});
