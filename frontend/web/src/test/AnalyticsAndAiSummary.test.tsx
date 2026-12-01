import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { AiSummaryPanel } from "@/features/reports/AiSummaryPanel";
import { AnalyticsPage } from "@/pages/AnalyticsPage";

vi.mock("@/api/client", () => ({
  client: { GET: vi.fn(), POST: vi.fn() },
  resetCsrf: vi.fn(),
}));

import { client } from "@/api/client";

const reply = (data: unknown, status = 200) =>
  ({ data, error: status >= 400 ? data : undefined, response: new Response(null, { status }) }) as never;

const ANALYTICS = {
  totals: { members: 12, events: 3, check_ins: 20, points: 150, check_in_attempts: 10, rejected_attempts: 2 },
  houses: [
    { house_id: 1, name: "Java", members: 6, check_ins: 12, active_members: 5, participation_pct: 83.3, points: 90 },
    { house_id: 2, name: "Perl", members: 6, check_ins: 8, active_members: 3, participation_pct: 50, points: 60 },
  ],
  weekly_check_ins: [{ week: "2026-11-23", check_ins: 20 }],
  top_events: [{ event_id: 1, title: "House Quiz", check_ins: 15 }],
  methods: { qr_geofence: 18, manual: 2 },
  rejections: [{ reason: "outside_geofence", count: 2 }],
};

const SUMMARY = {
  kind: "analytics",
  generated_at: "2026-12-02T01:00:00+00:00",
  machine_generated: true,
  ai_available: true,
  model: "llama3.2:1b",
  summary: "- Java led turnout.",
  notice: "This summary was written by an AI model from the figures shown. Check it against the data before acting on it.",
  insights: ["20 check-ins and 150 points were recorded across 3 events."],
};

function wrap(node: React.ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{node}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("AnalyticsPage", () => {
  beforeEach(() => vi.clearAllMocks());

  it("compares the houses and shows rejected check-ins", async () => {
    vi.mocked(client.GET).mockResolvedValue(reply({ data: ANALYTICS }));
    wrap(<AnalyticsPage />);

    expect(await screen.findByText("House comparison")).toBeInTheDocument();
    expect(screen.getByText("83.3%")).toBeInTheDocument();
    expect(screen.getByText("20.0%")).toBeInTheDocument();
    expect(screen.getByText("outside geofence")).toBeInTheDocument();
    expect(screen.getByText(/1\. House Quiz/)).toBeInTheDocument();
  });

  it("asks again for the period the admin picks", async () => {
    vi.mocked(client.GET).mockResolvedValue(reply({ data: ANALYTICS }));
    wrap(<AnalyticsPage />);
    await screen.findByText("House comparison");

    await userEvent.click(screen.getByRole("button", { name: "90 days" }));

    await waitFor(() =>
      expect(vi.mocked(client.GET)).toHaveBeenLastCalledWith("/v1/analytics", { params: { query: { days: 90 } } }),
    );
  });

  it("shows a retry when the figures cannot be loaded", async () => {
    vi.mocked(client.GET).mockResolvedValue(reply({ message: "Server error" }, 500));
    wrap(<AnalyticsPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Server error");
  });
});

describe("AiSummaryPanel", () => {
  beforeEach(() => vi.clearAllMocks());

  it("labels the model's text as machine-written and keeps the calculated findings", async () => {
    vi.mocked(client.POST).mockResolvedValue(reply({ data: SUMMARY }));
    wrap(<AiSummaryPanel kind="analytics" />);

    await userEvent.click(screen.getByRole("button", { name: "Write summary" }));

    expect(await screen.findByText(/Written by AI \(llama3.2:1b\)/)).toBeInTheDocument();
    expect(screen.getByText("- Java led turnout.")).toBeInTheDocument();
    expect(screen.getByText(/20 check-ins and 150 points/)).toBeInTheDocument();
    expect(screen.getByText(/Check it against the data/)).toBeInTheDocument();
    expect(vi.mocked(client.POST)).toHaveBeenCalledWith("/v1/reports/summary", { body: { kind: "analytics", days: 30 } });
  });

  it("says plainly when the model is off and still shows the calculated findings", async () => {
    vi.mocked(client.POST).mockResolvedValue(
      reply({ data: { ...SUMMARY, ai_available: false, model: null, summary: null, notice: "The AI summary is not available right now. The findings below are calculated directly from the data." } }),
    );
    wrap(<AiSummaryPanel kind="attendance" />);

    await userEvent.click(screen.getByRole("button", { name: "Write summary" }));

    expect(await screen.findByText(/not available right now/)).toBeInTheDocument();
    expect(screen.queryByText(/Written by AI/)).not.toBeInTheDocument();
    expect(screen.getByText(/20 check-ins and 150 points/)).toBeInTheDocument();
  });

  it("shows the server's message when the request fails, and can be tried again", async () => {
    vi.mocked(client.POST).mockResolvedValue(reply({ message: "Too many requests." }, 429));
    wrap(<AiSummaryPanel kind="membership" />);

    await userEvent.click(screen.getByRole("button", { name: "Write summary" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Too many requests.");
    expect(screen.getByRole("button", { name: "Write summary" })).toBeEnabled();
  });
});
