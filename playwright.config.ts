import { defineConfig } from "@playwright/test";
const baseURL = process.env.BRIEFREADY_TEST_URL || "http://127.0.0.1:4173";
export default defineConfig({
  testDir: "./tests/browser",
  timeout: 90000,
  expect: { timeout: 20000 },
  workers: 2,
  reporter: "line",
  use: {
    baseURL,
    headless: true,
    launchOptions: process.env.BRIEFREADY_CHROMIUM
      ? { executablePath: process.env.BRIEFREADY_CHROMIUM }
      : {},
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1366, height: 900 } } },
    {
      name: "mobile",
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer:
    process.env.BRIEFREADY_TEST_URL ||
    process.env.BRIEFREADY_TEST_STATIC === "1"
      ? undefined
      : { command: "npm start", url: baseURL, reuseExistingServer: true },
});
