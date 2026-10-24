import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright E2E configuration for CISC House Hub (web.md §10).
 *
 * Prerequisites:
 *   1. Backend running: php artisan serve (port 8000)
 *   2. Frontend running: npm run dev -- --port 5173
 *   3. Seeded test user (admin@cischouse.test / password)
 *
 * Run: npx playwright test
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "html",
  use: {
    baseURL: "http://localhost:5173",
    trace: "on-first-retry",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: "npm run dev -- --port 5173",
    url: "http://localhost:5173",
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
