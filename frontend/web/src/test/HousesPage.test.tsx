import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

const auth = vi.hoisted(() => ({ role: "admin" as string }));

vi.mock("@/features/auth/AuthContext", () => ({
  useAuth: () => ({ user: { id: 1, full_name: "Test", role: auth.role }, logout: vi.fn() }),
}));

vi.mock("@/api/client", () => ({
  client: { GET: vi.fn(), POST: vi.fn(), PATCH: vi.fn(), DELETE: vi.fn() },
  resetCsrf: vi.fn(),
}));

import { client } from "@/api/client";
import { HousesPage } from "@/pages/HousesPage";

const HOUSES = [
  { id: 1, name: "Java", color_hex: "#4C2A72", motto: "Regal", description: "Java house" },
  { id: 2, name: "Python", color_hex: "#2E2A17", motto: "Precise", description: "Python house" },
];

function ok(data: unknown) {
  return { data, error: undefined, response: new Response(null, { status: 200 }) } as never;
}

function routeGet() {
  vi.mocked(client.GET).mockImplementation((async (path: string) => {
    if (path === "/v1/houses") return ok({ data: HOUSES, meta: { total: 2 } });
    if (path === "/v1/rankings") {
      return ok({
        data: [
          { rank: 1, house_id: 2, name: "Python", total_points: 80 },
          { rank: 2, house_id: 1, name: "Java", total_points: 55 },
        ],
      });
    }
    if (path === "/v1/reports/membership") {
      return ok({
        data: [],
        meta: {
          houses: [
            { house_id: 1, name: "Java", members: 12 },
            { house_id: 2, name: "Python", members: 9 },
          ],
        },
      });
    }
    return ok({ data: [] });
  }) as never);
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <HousesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("HousesPage", () => {
  beforeEach(() => {
    vi.mocked(client.GET).mockReset();
    auth.role = "admin";
    routeGet();
  });

  it("joins rank, points and roster size from the standings and report APIs", async () => {
    renderPage();

    const java = (await screen.findByRole("heading", { name: "Java" })).closest("li")!;
    expect(await within(java).findByText("12")).toBeInTheDocument();
    expect(within(java).getByText("Rank 2")).toBeInTheDocument();
    expect(within(java).getByText("55")).toBeInTheDocument();
    expect(within(java).getByRole("link", { name: /members/i })).toHaveAttribute(
      "href",
      "/students?house=1",
    );
  });

  it("does not request the membership report or offer rosters to students", async () => {
    auth.role = "student";
    renderPage();

    await screen.findByRole("heading", { name: "Java" });
    expect(screen.queryByRole("link", { name: /members/i })).not.toBeInTheDocument();
    const paths = vi.mocked(client.GET).mock.calls.map((call) => call[0]);
    expect(paths).not.toContain("/v1/reports/membership");
  });
});
