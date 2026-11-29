import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/features/auth/AuthContext", () => ({
  useAuth: () => ({ user: { id: 1, full_name: "Test", role: "admin" } }),
}));

vi.mock("@/api/client", () => ({
  client: {
    GET: vi.fn(async (path: string) => {
      const body: Record<string, unknown> = {
        "/v1/events": {
          data: [
            { id: 2, title: "Founders Parade", status: "completed", starts_at: "2026-11-05T01:00:00Z", venue_name: "Quad" },
            { id: 1, title: "Quiz Bowl", status: "ongoing", starts_at: "2026-11-29T01:00:00Z", venue_name: "Commons" },
          ],
        },
        "/v1/houses": { data: [{ id: 1, name: "Java" }] },
        // Exactly as ApiResponse::ok sends it: the summary is wrapped in `data`.
        "/v1/events/{event}/attendance/summary": {
          data: { event_id: 1, total: 65, by_house: [{ house_id: 1, present: 65 }] },
        },
        "/v1/events/{event}/attendance": { data: [] },
      };
      return { data: body[path] ?? { data: [] }, error: undefined };
    }),
  },
  resetCsrf: vi.fn(),
}));

import { AttendancePage } from "@/pages/AttendancePage";

describe("AttendancePage", () => {
  it("lists events to choose from, live ones first, and shows the house totals", async () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <AttendancePage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const picker = await screen.findByRole("navigation", { name: "Events" });
    const choices = within(picker).getAllByRole("button");
    expect(choices[0]).toHaveTextContent("Quiz Bowl");
    expect(choices[0]).toHaveTextContent(/live/i);
    expect(choices[1]).toHaveTextContent("Founders Parade");

    await userEvent.click(choices[0]);

    expect(choices[0]).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByText("total present")).toBeInTheDocument();
    expect(screen.getAllByText("65").length).toBeGreaterThan(0);
    expect(screen.queryByText(/no attendance has been recorded/i)).not.toBeInTheDocument();
  });
});
