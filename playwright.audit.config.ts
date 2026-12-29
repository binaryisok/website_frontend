import { defineConfig } from "@playwright/test";
// UI flow audit against a running platform stack. See docs/ui-audit/README.md.
export default defineConfig({
  testDir: "e2e/audit",
  testMatch: "*.audit.ts",
  outputDir: "test-results/ui-audit",
  workers: 1,
  use: {
    baseURL: process.env.PLATFORM_URL || "http://127.0.0.1:13000",
    actionTimeout: 15000,
    viewport: { width: 1280, height: 800 },
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
});
