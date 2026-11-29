import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/api/client", () => ({
  client: {
    GET: vi.fn(async () => ({
      data: {
        data: [
          { rank: 1, house_id: 1, name: "Java", total_points: 195 },
          { rank: 1, house_id: 2, name: "Python", total_points: 195 },
          { rank: 3, house_id: 3, name: "Perl", total_points: 170 },
        ],
      },
      error: undefined,
    })),
  },
  resetCsrf: vi.fn(),
}));

import { RankingsPage } from "@/pages/RankingsPage";

describe("RankingsPage", () => {
  it("names every house tied for first instead of picking one as leader", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <RankingsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "House Rankings: Java and Python are tied for first",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "House standings" })).toBeInTheDocument();
    expect(screen.queryByText(/currently leading/i)).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /ledger/i })).toHaveLength(3);
  });
});
