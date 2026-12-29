import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:3100";
export default defineConfig({
  testDir: "e2e",
  use: {
    baseURL,
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH,
    },
  },
  webServer: {
    command: "sh tests/backend.sh",
    url: baseURL + "/health",
    timeout: 180000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 15000 },
  },
});
