import { defineConfig } from "@playwright/test"

const baseURL = process.env.HARU_BASE || "http://127.0.0.1:5184"
if (!["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname))
  throw Error("The browser checks are for a local preview only.")

export default defineConfig({
  use: {
    baseURL,
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
    timezoneId: "Asia/Ho_Chi_Minh",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  workers: 2,
  timeout: 65_000,
  expect: { timeout: 8500 },
})
