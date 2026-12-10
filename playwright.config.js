import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests. Playwright starts its own stack, so a running dev server or
 * preview (ports 3000/4000) is never touched:
 *   API: in-memory MongoDB via server/scripts/dev-memory.js on 127.0.0.1:4300
 *   Web: production build in client/.next-e2e served on 127.0.0.1:3300
 * 127.0.0.1 (not localhost) keeps its cookies separate from a localhost preview.
 */
const WEB_PORT = 3300;
const API_PORT = 4300;
const WEB_URL = `http://127.0.0.1:${WEB_PORT}`;
const API_URL = `http://127.0.0.1:${API_PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: WEB_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: `node scripts/dev-memory.js ${API_PORT}`,
      cwd: "./server",
      url: `${API_URL}/api/health`,
      env: { CLIENT_URL: WEB_URL },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `npx next build && npx next start -p ${WEB_PORT} -H 127.0.0.1`,
      cwd: "./client",
      url: WEB_URL,
      env: { NEXT_DIST_DIR: ".next-e2e", API_URL },
      reuseExistingServer: false,
      timeout: 300_000,
    },
  ],
});
