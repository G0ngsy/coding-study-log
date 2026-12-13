import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/live.spec.ts",
  workers: 1,
  timeout: 90000,
  use: {
    baseURL: "http://127.0.0.1:3212",
    trace: "off",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    command: "npm run build && npm start -- --hostname 127.0.0.1 --port 3212",
    url: "http://127.0.0.1:3212",
    timeout: 120000,
    reuseExistingServer: false,
  },
});
