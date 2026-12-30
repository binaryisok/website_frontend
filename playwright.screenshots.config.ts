import { defineConfig } from "@playwright/test";
import { widths } from "./e2e/screens/screens";
// Screen capture for docs/screenshots/. Run `npx tsx scripts/screenshots.ts`.
// Without PLATFORM_URL it starts the same integration stack as the e2e suite.
const platform = process.env.PLATFORM_URL;
const baseURL = platform || "http://127.0.0.1:3100";
export default defineConfig({
  testDir: "e2e/screens",
  testMatch: "*.screens.ts",
  outputDir: "test-results/screenshots",
  workers: 1,
  use: {
    baseURL,
    serviceWorkers: "block",
    timezoneId: "Asia/Kolkata",
    locale: "en-IN",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  projects: widths.map((w) => ({
    name: w.dir,
    use: { viewport: { width: w.width, height: w.height } },
  })),
  webServer: platform
    ? undefined
    : {
        command: "sh tests/backend.sh",
        url: baseURL + "/health",
        timeout: 180000,
        gracefulShutdown: { signal: "SIGTERM", timeout: 15000 },
      },
});
