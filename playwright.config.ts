import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:8791";

export default defineConfig({
  testDir: "tests/e2e",
  workers: 2,
  use: { baseURL, timezoneId: "Asia/Shanghai", locale: "zh-CN" },
  projects: [
    { name: "desktop", use: { browserName: "chromium", viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { browserName: "webkit", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: "npm run preview -- --port 8791",
    url: baseURL,
    timeout: 30000,
  },
});
