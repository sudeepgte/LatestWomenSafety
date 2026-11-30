import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  retries: 0,
  workers: 1,
  timeout: 300_000,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    headless: false,
    launchOptions: {
      slowMo: 1000,
    },
    trace: "on",
    screenshot: "on",
    video: "off",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        channel: "chrome",
      },
    },
  ],
});
