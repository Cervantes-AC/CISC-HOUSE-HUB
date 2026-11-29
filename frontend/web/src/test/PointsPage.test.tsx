import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

const auth = vi.hoisted(() => ({ role: "admin" as string }));

vi.mock("@/features/auth/AuthContext", () => ({
  useAuth: () => ({ user: { id: 7, full_name: "Test", role: auth.role, officer_house_id: 1 } }),
}));

vi.mock("@/api/client", () => ({
  client: { GET: vi.fn(), POST: vi.fn(), PATCH: vi.fn(), DELETE: vi.fn() },
  resetCsrf: vi.fn(),
}));

import { client } from "@/api/client";
import { PointsPage } from "@/pages/PointsPage";

function award(id: number, awardedBy: number, remarks: string) {
  return {
    id,
    house_id: 1,
    event_id: null,
    rule_id: null,
    points: 5,
    remarks,
    awarded_by: awardedBy,
    awarded_at: "2026-11-01T00:00:00Z",
    voided_at: null,
    void_reason: null,
  };
}

function renderLedger() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <PointsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function voidButtonIn(text: string) {
  const row = (await screen.findByText(text)).closest("tr")!;
  return within(row).queryByRole("button", { name: /void/i });
}

describe("PointsPage void action (mirrors PointAwardPolicy::void)", () => {
  beforeEach(() => {
    vi.mocked(client.GET).mockImplementation((async (path: string) => ({
      data:
        path === "/v1/point-awards"
          ? {
              data: [award(1, 7, "Mine"), award(2, 99, "Someone else's")],
              meta: { current_page: 1, last_page: 1, total: 2 },
            }
          : { data: [] },
      error: undefined,
      response: new Response(null, { status: 200 }),
    })) as never);
  });

  it("offers a house officer Void only on awards they made", async () => {
    auth.role = "house_officer";
    renderLedger();

    expect(await voidButtonIn("Mine")).toBeInTheDocument();
    expect(await voidButtonIn("Someone else's")).not.toBeInTheDocument();
  });

  it("offers an administrator Void on every award", async () => {
    auth.role = "admin";
    renderLedger();

    expect(await voidButtonIn("Mine")).toBeInTheDocument();
    expect(await voidButtonIn("Someone else's")).toBeInTheDocument();
  });
});
