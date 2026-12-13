import { defineConfig, devices } from "@playwright/test";
const remoteUrl = process.env.LIVE_BASE_URL;
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/live.spec.ts",
  workers: 1,
  timeout: 90000,
  use: {
    baseURL: remoteUrl ?? "http://127.0.0.1:3212",
    trace: "off",
    ...devices[process.env.LIVE_MOBILE === "1" ? "Pixel 7" : "Desktop Chrome"],
  },
  webServer: remoteUrl
    ? undefined
    : {
        command:
          "npm run build && npm start -- --hostname 127.0.0.1 --port 3212",
        url: "http://127.0.0.1:3212",
        timeout: 120000,
        reuseExistingServer: false,
      },
});
