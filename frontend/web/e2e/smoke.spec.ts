import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/**
 * E2E Smoke (web.md §10): public landing page, sign-in and dashboard access.
 *
 * Requires the Vite dev server on :5173 with the Laravel API reachable through
 * its proxy, and seed data containing:
 *   - admin@cischouse.test / password
 */

const BASE = "http://localhost:5173";

async function signIn(page: import("@playwright/test").Page) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email").fill("admin@cischouse.test");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible({ timeout: 10_000 });
}

test.describe("Public site", () => {
  test("serves the landing page to guests", async ({ page }) => {
    await page.goto(BASE);

    await expect(page.getByRole("heading", { level: 1 })).toContainText(/every house/i);
    await expect(page.getByRole("link", { name: /create account/i }).first()).toBeVisible();
  });

  test("protects the application routes", async ({ page }) => {
    await page.goto(`${BASE}/students`);
    await expect(page).toHaveURL(/\/login/);
  });

  test("landing page passes axe accessibility scan", async ({ page }) => {
    await page.goto(BASE);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
});

test.describe("Authentication", () => {
  test("login with valid credentials navigates to the dashboard", async ({ page }) => {
    await signIn(page);
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("login with invalid credentials shows an error", async ({ page }) => {
    await page.goto(`${BASE}/login`);

    await page.getByLabel("Email").fill("bad@cischouse.test");
    await page.getByLabel("Password").fill("wrong");
    await page.getByRole("button", { name: /sign in/i }).click();

    await expect(page.getByRole("alert")).toBeVisible({ timeout: 10_000 });
  });

  test("login page passes axe accessibility scan", async ({ page }) => {
    await page.goto(`${BASE}/login`);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
});

test.describe("Application shell", () => {
  test("sidebar navigation is keyboard accessible", async ({ page }) => {
    await signIn(page);

    await page.keyboard.press("Tab");
    await expect(page.getByText("Skip to main content")).toBeVisible();

    const nav = page.getByRole("navigation", { name: /main navigation/i });
    await expect(nav).toBeVisible();
  });

  test("dashboard passes axe accessibility scan", async ({ page }) => {
    await signIn(page);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
});
