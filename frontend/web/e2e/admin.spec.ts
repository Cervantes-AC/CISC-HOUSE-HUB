import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/**
 * Admin-surface walkthrough: the audit trail filters, the inbox unread filter,
 * the account directory dialog and the two guard destinations.
 *
 * One session, one test: /v1/auth/login is rate limited to five attempts per
 * minute per email + IP (AppServiceProvider), and smoke.spec.ts already spends
 * four of them. Signing in once here keeps a full-suite run inside the limit.
 *
 * Prerequisites match smoke.spec.ts: Vite on :5173 with the Laravel API
 * proxied, and the seeded administrator (admin@cischouse.test / password).
 */

const BASE = "http://localhost:5173";

/** Animations off, then a beat: axe must measure settled colours. */
async function settleForScan(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(1_000);
}

/**
 * Open a screen and wait for its lazy chunk to actually arrive.
 *
 * Every app page is code-split behind `RouteFallback`, whose sr-only
 * `<h1>Loading page</h1>` is the document's only level-one heading until the
 * page mounts and replaces it — so asserting on that one heading is exactly
 * "the fallback is gone". The allowance matters in dev: Vite transforms the
 * page module and its dependencies on first request while `php artisan serve`
 * answers the page's queries one at a time, and `page.goto` resolves long
 * before either has finished. Without it, the first screen visited in this test
 * fails on the 5s default while later ones pass.
 */
const COLD_LOAD = 20_000;

async function openScreen(page: Page, path: string) {
  await page.goto(`${BASE}${path}`);
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Loading page", {
    timeout: COLD_LOAD,
  });
}

test("admin surfaces render, filter and stay accessible", async ({ page }) => {
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email").fill("admin@cischouse.test");
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible({
    timeout: COLD_LOAD,
  });

  // ── Audit trail: filters are wired to the API ────────────────────────────
  await openScreen(page, "/audit-logs");
  await expect(page.getByRole("heading", { name: "Audit Log" })).toBeVisible();

  const clear = page.getByRole("button", { name: "Clear" });
  await expect(clear).toBeDisabled();

  // The action list is grouped by domain and reads as prose, not dot notation.
  await expect(
    page.getByRole("option", { name: "User account · approved", exact: true }),
  ).toBeAttached();

  const filtered = page.waitForRequest(
    (request) =>
      request.url().includes("/audit-logs") && request.url().includes("entity_type=event"),
  );
  await page.getByLabel("Entity").selectOption({ label: "Event" });
  await filtered;
  await expect(clear).toBeEnabled();

  // Clearing returns to the unfiltered query, which may still sit inside the
  // 60s stale window — the UI state is the contract here, not another fetch.
  await clear.click();
  await expect(page.getByLabel("Entity")).toHaveValue("");
  await expect(clear).toBeDisabled();

  await settleForScan(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // ── Inbox: the unread filter reaches the API ─────────────────────────────
  await openScreen(page, "/notifications");
  await expect(page.getByRole("heading", { name: "Notifications" })).toBeVisible();

  const unreadRequest = page.waitForRequest(
    (request) => request.url().includes("/notifications") && request.url().includes("unread=true"),
  );
  await page.getByRole("button", { name: "Unread only" }).click();
  await unreadRequest;
  await expect(page.getByRole("button", { name: "Unread only" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // ── Account directory: dialog opens and closes, nothing is written ───────
  await openScreen(page, "/users");
  await expect(page.getByRole("heading", { name: "User accounts" })).toBeVisible();
  // An idle page must not show a stale success banner.
  await expect(page.getByRole("alert")).toHaveCount(0);

  await page.getByRole("button", { name: "Manage" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  // Two controls match /close/i: the icon button's aria-label and the footer
  // action. Target the footer action by its exact name.
  const close = dialog.getByRole("button", { name: "Close", exact: true });
  await expect(close).toBeVisible();
  await close.click();
  await expect(dialog).toBeHidden();

  await settleForScan(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // ── Guard destinations ──────────────────────────────────────────────────
  await openScreen(page, "/check-in");
  await expect(page).toHaveURL(/\/access-denied/);
  await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();
  // The role is only named when the session carries one — no empty "(role: )".
  await expect(page.getByText("(role:")).not.toContainText("(role: )");

  await openScreen(page, "/not-a-real-page");
  await expect(page.getByRole("heading", { name: "This page does not exist" })).toBeVisible();

  // ── Mobile: wide tables scroll inside their shell, not the page ──────────
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/dashboard", "/audit-logs", "/users"]) {
    await openScreen(page, path);

    const { scroll, client } = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(scroll, `${path} overflows the 390px viewport`).toBeLessThanOrEqual(client);
  }
});
