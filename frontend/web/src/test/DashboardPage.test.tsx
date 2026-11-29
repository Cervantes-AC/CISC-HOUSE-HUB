import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

const auth = vi.hoisted(() => ({ role: "admin" as string }));

vi.mock("@/features/auth/AuthContext", () => ({
  useAuth: () => ({ user: { id: 7, full_name: "Test", role: auth.role, officer_house_id: null } }),
}));

vi.mock("@/api/client", () => ({
  client: { GET: vi.fn(), POST: vi.fn() },
  resetCsrf: vi.fn(),
}));

import { client } from "@/api/client";
import { DashboardPage } from "@/pages/DashboardPage";
import { AttendancePage } from "@/pages/AttendancePage";
import userEvent from "@testing-library/user-event";

const ok = (data: unknown) => ({
  data,
  error: undefined,
  response: new Response(null, { status: 200 }),
});

const LIVE = { id: 6, title: "Quiz Bowl", venue_name: "Commons", status: "ongoing", starts_at: "2026-11-29T19:00:00Z", ends_at: "2026-11-29T22:00:00Z", houses: [] };
const NEXT = { id: 7, title: "Founders Parade", venue_name: "Quad", status: "scheduled", starts_at: "2099-12-05T09:00:00Z", ends_at: "2099-12-05T11:00:00Z", houses: [] };

function route(path: string, options?: { params?: { query?: Record<string, unknown> } }) {
  const query = options?.params?.query ?? {};
  switch (path) {
    case "/v1/rankings":
      return ok({ data: [
        { rank: 1, house_id: 1, name: "Java", total_points: 195 },
        { rank: 1, house_id: 2, name: "Python", total_points: 195 },
        { rank: 3, house_id: 3, name: "Perl", total_points: 170 },
      ] });
    case "/v1/events":
      return ok({ data: query.status === "ongoing" ? [LIVE] : [NEXT] });
    case "/v1/events/{event}/attendance/summary":
      return ok({ data: { event_id: 6, total: 65, by_house: [] } });
    case "/v1/point-awards":
      return ok({ data: [
        { id: 1, points: -5, remarks: "Late to setup", awarded_at: "2026-11-26T00:00:00Z", voided_at: null, house: { id: 1, name: "Java" } },
      ] });
    case "/v1/reports/membership":
      return ok({ data: [], meta: { total: 702, houses: [{ house_id: 1, name: "Java", members: 236 }] } });
    case "/v1/reports/attendance":
      return ok({ data: { summary: { events: 5, records: 1433 }, per_house: [{ house_id: 3, name: "Perl", records: 601 }], events: [] } });
    case "/v1/notifications":
      return ok({ data: [], meta: { unread_count: 0 } });
    case "/v1/users":
      return ok({ data: [], meta: { total: 3 } });
    default:
      return ok({ data: [] });
  }
}

function renderDashboard() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const requested = () => vi.mocked(client.GET).mock.calls.map((call) => String(call[0]));

describe("DashboardPage", () => {
  beforeEach(() => {
    auth.role = "admin";
    vi.mocked(client.GET).mockReset();
    vi.mocked(client.GET).mockImplementation((async (path: string, options: never) =>
      route(path, options)) as never);
  });

  it("states the tie, shows the live event, turnout and signed ledger entries", async () => {
    renderDashboard();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Dashboard: Java and Python are tied for first" }),
    ).toBeInTheDocument();
    const live = await screen.findByRole("region", { name: "Happening now" });
    expect(await within(live).findByText("65")).toBeInTheDocument();
    expect(within(live).getByText("Quiz Bowl")).toBeInTheDocument();
    expect(await screen.findByText("Founders Parade")).toBeInTheDocument();
    expect(await screen.findByText("1,433")).toBeInTheDocument();
    expect(await screen.findByText("−5")).toBeInTheDocument();
    expect(await screen.findByText("Tied first, 236 members")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "3 accounts waiting for approval" })).toBeInTheDocument();
  });

  it("survives going from the live event to that event on the Attendance page and back", async () => {
    vi.mocked(client.GET).mockImplementation((async (path: string, options: never) => {
      const query = (options as { params?: { query?: { status?: string } } })?.params?.query;
      if (path === "/v1/events/{event}/attendance/summary") {
        return ok({ data: { event_id: 6, total: 65, by_house: [{ house_id: 1, present: 65 }] } });
      }
      return path === "/v1/events" && !query?.status ? ok({ data: [LIVE, NEXT] }) : route(path, options);
    }) as never);
    // The app's own cache settings keep an answer fresh across a page change.
    const cache = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } });
    const page = (element: React.ReactElement) => (
      <QueryClientProvider client={cache}>
        <MemoryRouter>{element}</MemoryRouter>
      </QueryClientProvider>
    );

    const view = render(page(<DashboardPage />));
    const live = await screen.findByRole("region", { name: "Happening now" });
    await within(live).findByText("65");

    view.rerender(page(<AttendancePage />));
    const picker = await screen.findByRole("navigation", { name: "Events" });
    await userEvent.click(within(picker).getByRole("button", { name: /Quiz Bowl/ }));
    expect(await screen.findByText("total present")).toBeInTheDocument();

    view.rerender(page(<DashboardPage />));
    const again = await screen.findByRole("region", { name: "Happening now" });
    expect(await within(again).findByText("65")).toBeInTheDocument();
  });

  it("asks students for no staff-only data and shows them check-in", async () => {
    auth.role = "student";
    renderDashboard();

    await screen.findByRole("heading", { level: 1, name: /tied for first/ });
    expect(await screen.findByRole("link", { name: "Check in to this event" })).toHaveAttribute(
      "href",
      "/check-in?event=6",
    );
    expect(screen.queryByRole("region", { name: "Turnout, last 30 days" })).not.toBeInTheDocument();
    expect(requested().filter((path) => path.startsWith("/v1/reports") || path === "/v1/users")).toEqual([]);
  });
});
