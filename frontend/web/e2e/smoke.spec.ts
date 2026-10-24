import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/**
 * E2E Smoke: Login → Dashboard flow (web.md §10, Phase 10).
 *
 * Requires running backend + seed data with:
 *   - admin@cischouse.test / password
 */

const BASE = "http://localhost:5173";

test.describe("Login and Dashboard", () => {
  test("redirects unauthenticated visitors to /login", async ({ page }) => {
    await page.goto(`${BASE}/`);
    await expect(page).toHaveURL(/\/login/);
  });

  test("login with valid credentials navigates to dashboard", async ({ page }) => {
    await page.goto(`${BASE}/login`);

    await page.getByLabel("Email").fill("admin@cischouse.test");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: /sign in/i }).click();

    // Should land on dashboard (index route)
    await expect(page).toHaveURL(BASE + "/", { timeout: 10_000 });
    await expect(page.getByRole("heading", { name: /dashboard/i })).toBeVisible({ timeout: 10_000 });
  });

  test("login with invalid credentials shows error", async ({ page }) => {
    await page.goto(`${BASE}/login`);

    await page.getByLabel("Email").fill("bad@cischouse.test");
    await page.getByLabel("Password").fill("wrong");
    await page.getByRole("button", { name: /sign in/i }).click();

    await expect(page.getByRole("alert")).toBeVisible({ timeout: 10_000 });
  });

  test("sidebar navigation is keyboard accessible", async ({ page }) => {
    // Login first
    await page.goto(`${BASE}/login`);
    await page.getByLabel("Email").fill("admin@cischouse.test");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page.getByRole("heading", { name: /dashboard/i })).toBeVisible({ timeout: 10_000 });

    // Skip-link should appear on focus
    await page.keyboard.press("Tab");
    const skipLink = page.getByText("Skip to main content");
    await expect(skipLink).toBeVisible();

    // Navigate using Tab to sidebar links
    await page.keyboard.press("Escape"); // dismiss skip
    const nav = page.getByRole("navigation", { name: /main navigation/i });
    await expect(nav).toBeVisible();
  });

  test("dashboard passes axe accessibility scan", async ({ page }) => {
    // Login
    await page.goto(`${BASE}/login`);
    await page.getByLabel("Email").fill("admin@cischouse.test");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page.getByRole("heading", { name: /dashboard/i })).toBeVisible({ timeout: 10_000 });

    // Run axe
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test("login page passes axe accessibility scan", async ({ page }) => {
    await page.goto(`${BASE}/login`);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
});
