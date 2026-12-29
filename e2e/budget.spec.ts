import { test, expect, chromium } from "@playwright/test";
import { signup } from "./account";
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
