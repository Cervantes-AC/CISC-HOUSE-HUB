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
  // Exact match: the show/hide toggle's name also contains "password".
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: /sign in/i }).click();
  // Generous: `/dashboard` is a lazy route and a cold dev server has to
  // transform its chunk (plus the chart chunk) before the heading exists.
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible({ timeout: 20_000 });
}

/**
 * Put the page in a state axe can measure honestly: entrance animations off,
 * then a beat for anything already mid-flight to land.
 *
 * Axe reads the *computed* colour of every element. Scanned while a reveal is
 * still fading, an opaque button reports the half-transparent pixel blend
 * behind it as its background and produces contrast failures no settled page
 * has. Reduced motion also exercises the no-animation code path.
 */
async function settleForScan(page: import("@playwright/test").Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(1_000);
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
    await settleForScan(page);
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
    await page.getByLabel("Password", { exact: true }).fill("wrong");
    await page.getByRole("button", { name: /sign in/i }).click();

    await expect(page.getByRole("alert")).toBeVisible({ timeout: 10_000 });
  });

  test("login page passes axe accessibility scan", async ({ page }) => {
    await page.goto(`${BASE}/login`);
    // The account screens are code-split; scan the rendered form, not the fallback.
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await settleForScan(page);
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

  test("dashboard fits a 360px phone without sideways scrolling", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await signIn(page);
    await expect(page.getByRole("link", { name: "Open inbox" })).toBeVisible();
    await page.waitForLoadState("networkidle");

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });

  test("dashboard passes axe accessibility scan", async ({ page }) => {
    await signIn(page);
    await settleForScan(page);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
});
