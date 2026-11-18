import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";

/**
 * Role-aware navigation (Phase 5/8). These links are cosmetic: Laravel still
 * rejects the request for a role the server does not authorize. The test pins
 * that the shell stops offering admin-only destinations to non-admins.
 */
const auth = vi.hoisted(() => ({
  currentUser: {
    id: 1,
    full_name: "Admin User",
    email: "admin@test.com",
    role: "admin",
    officer_house_id: null,
    is_active: true,
    account_status: "active",
    last_login_at: null,
  } as Record<string, unknown>,
}));

vi.mock("@/features/auth/AuthContext", () => ({
  useAuth: () => ({ user: auth.currentUser, logout: vi.fn() }),
}));

vi.mock("@/features/notifications/api", () => ({
  useNotificationSummary: () => ({ data: { rows: [], unread: 0 }, isPending: false }),
}));

vi.mock("@/api/client", () => ({
  client: { GET: vi.fn(), POST: vi.fn(), PATCH: vi.fn(), DELETE: vi.fn() },
  resetCsrf: vi.fn(),
}));

import { AppLayout } from "@/components/AppLayout";

const ADMIN = { ...auth.currentUser };
const FACULTY = { ...auth.currentUser, role: "faculty" };
const STUDENT = { ...auth.currentUser, role: "student" };

function renderShell() {
  return render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<p>Dashboard body</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

/** The shell renders the sidebar plus a mobile drawer, so links repeat. */
function navLinks(name: RegExp) {
  return screen.queryAllByRole("link", { name });
}

describe("AppLayout navigation", () => {
  beforeEach(() => {
    auth.currentUser = ADMIN;
  });

  it("offers the user directory and audit trail to administrators", () => {
    renderShell();

    expect(navLinks(/user accounts/i).length).toBeGreaterThan(0);
    expect(navLinks(/audit logs/i).length).toBeGreaterThan(0);
    expect(navLinks(/reports/i).length).toBeGreaterThan(0);
    expect(navLinks(/^points$/i).length).toBeGreaterThan(0);
  });

  it("hides the user directory from faculty while keeping reports", () => {
    auth.currentUser = FACULTY;
    renderShell();

    expect(navLinks(/user accounts/i)).toHaveLength(0);
    expect(navLinks(/audit logs/i)).toHaveLength(0);
    expect(navLinks(/^students$/i).length).toBeGreaterThan(0);
    expect(navLinks(/^reports$/i).length).toBeGreaterThan(0);
  });

  it("hides staff records from students", () => {
    auth.currentUser = STUDENT;
    renderShell();

    expect(navLinks(/^students$/i)).toHaveLength(0);
    expect(navLinks(/^reports$/i)).toHaveLength(0);
    expect(navLinks(/^user accounts$/i)).toHaveLength(0);
    // Every role keeps the public modules.
    expect(navLinks(/^rankings$/i).length).toBeGreaterThan(0);
    expect(navLinks(/^announcements$/i).length).toBeGreaterThan(0);
  });
});
