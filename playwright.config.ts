import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:3100";
export default defineConfig({
  testDir: "e2e",
  use: {
    baseURL,
    launchOptions: {
      args: ["--use-fake-device-for-media-stream"],
      executablePath: process.env.CHROMIUM_PATH,
    },
  },
  webServer: [
    {
      command: "sh tests/backend.sh",
      url: "http://127.0.0.1:3199/v1/health",
      timeout: 120000,
      gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
    },
    {
      command:
        "STUDY_API_URL=http://127.0.0.1:3199 PORT=3100 HOSTNAME=127.0.0.1 npm start",
      url: baseURL,
    },
  ],
});
