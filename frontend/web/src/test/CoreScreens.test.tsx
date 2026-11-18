import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

/**
 * Smoke tests for the Phase 4/5 screens: each renders its real query hooks
 * against a mocked openapi-fetch client, so a broken endpoint path, envelope
 * shape or required prop fails here rather than at runtime.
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

vi.mock("@/api/client", () => ({
  client: { GET: vi.fn(), POST: vi.fn(), PATCH: vi.fn(), DELETE: vi.fn() },
  resetCsrf: vi.fn(),
}));

import { client } from "@/api/client";
import { EventsPage } from "@/pages/EventsPage";
import { PointsPage } from "@/pages/PointsPage";
import { StudentsPage } from "@/pages/StudentsPage";

const META = { current_page: 1, last_page: 1, per_page: 25, total: 1 };

const AWARD = {
  id: 1,
  house_id: 1,
  house: { id: 1, name: "Java" },
  points: 15,
  remarks: "Won the quiz bowl",
  awarded_at: "2026-10-01T08:00:00+00:00",
  voided_at: null,
  void_reason: null,
  event: null,
  rule: null,
};

const EVENT = {
  id: 7,
  title: "General Assembly",
  description: null,
  venue_name: "Auditorium",
  starts_at: "2026-11-05T01:00:00+00:00",
  ends_at: "2026-11-05T05:00:00+00:00",
  status: "scheduled",
  houses: [{ id: 1, name: "Java" }],
};

const STUDENT = {
  id: 3,
  student_number: "2026-0001",
  first_name: "Maria",
  middle_name: null,
  last_name: "Santos",
  course: "BS Computer Science",
  year_level: 2,
  is_active: true,
  house: { house_id: 1, house_name: "Java" },
};

function ok(data: unknown) {
  return { data, error: undefined, response: new Response(null, { status: 200 }) } as never;
}

/** Route the mocked GET per endpoint; anything else answers with an empty page. */
function mockGetByPath() {
  vi.mocked(client.GET).mockImplementation((async (path: string) => {
    switch (path) {
      case "/v1/point-awards":
        return ok({ data: [AWARD], meta: META });
      case "/v1/point-rules":
        return ok({ data: [], meta: { ...META, total: 0 } });
      case "/v1/events":
        return ok({ data: [EVENT], meta: META });
      case "/v1/students":
        return ok({ data: [STUDENT], meta: META });
      case "/v1/houses":
        return ok({ data: [{ id: 1, name: "Java" }], meta: META });
      default:
        return ok({ data: [], meta: { ...META, total: 0 } });
    }
  }) as never);
}

function renderPage(ui: React.ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Core module screens", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.currentUser = { ...auth.currentUser, role: "admin" };
    mockGetByPath();
  });

  it("renders the point ledger with its void action", async () => {
    renderPage(<PointsPage />);

    expect(await screen.findByText("Won the quiz bowl")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Points" })).toBeInTheDocument();
    expect(screen.getByText("+15")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /void/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /award points/i })).toBeInTheDocument();
  });

  it("renders events with the lifecycle actions staff may take", async () => {
    renderPage(<EventsPage />);

    expect(await screen.findByText("General Assembly")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Events" })).toBeInTheDocument();
    // A scheduled event offers exactly the transitions EventStatus allows.
    expect(screen.getByRole("button", { name: /^start$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^cancel$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^edit$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /venue qr/i })).toBeInTheDocument();
  });

  it("offers house assignment to administrators on the student roster", async () => {
    renderPage(<StudentsPage />);

    expect(await screen.findByText("Santos, Maria")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /actions/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /transfer/i })).toBeInTheDocument();
  });

  it("hides roster maintenance from faculty", async () => {
    auth.currentUser = { ...auth.currentUser, role: "faculty" };
    renderPage(<StudentsPage />);

    expect(await screen.findByText("Santos, Maria")).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: /actions/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /add student/i })).not.toBeInTheDocument();
  });
});
