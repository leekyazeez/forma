import { defineConfig } from "@playwright/test";

const baseURL = "http://localhost:4321";
export default defineConfig({
  testDir: "e2e",
  outputDir: "work/test-results",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    actionTimeout: 12_000,
    navigationTimeout: 60_000,
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: "npx expo start --web --port 4321 --localhost --max-workers 2",
    url: baseURL,
    env: { BROWSER: "none", CI: "1", EXPO_NO_TELEMETRY: "1", EXPO_OFFLINE: "1" },
    timeout: 120_000,
  },
});
