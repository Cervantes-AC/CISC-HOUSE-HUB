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
  // The local API is `php artisan serve`, which handles one request at a time.
  // A dashboard load fires several API calls plus a cold Vite transform of the
  // lazily-loaded page chunk, so parallel workers starve each other and trip
  // the navigation timeouts. Locally the suite runs serially; CI runs against
  // real Nginx + PHP-FPM and can parallelise.
  workers: process.env.CI ? 4 : 1,
  // Multi-screen journeys (admin.spec.ts) take ~40s against the single-threaded
  // dev API; the 30s default fails them on the speed of the stack, not on a bug.
  timeout: 90_000,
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
