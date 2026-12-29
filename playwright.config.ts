import { defineConfig } from "@playwright/test";
const platform = process.env.PLATFORM_URL;
const baseURL = platform || "http://127.0.0.1:3100";
export default defineConfig({
  testMatch: platform ? "worksheet.spec.ts" : "**/*.spec.ts",
  testDir: "e2e",
  use: {
    baseURL,
    // Request mocks do not see requests a service worker answers, so only
    // e2e/offline.spec.ts lets the worker run.
    serviceWorkers: "block",
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH,
    },
  },
  webServer: platform
    ? undefined
    : {
        command: "sh tests/backend.sh",
        url: baseURL + "/health",
        timeout: 180000,
        gracefulShutdown: { signal: "SIGTERM", timeout: 15000 },
      },
});
