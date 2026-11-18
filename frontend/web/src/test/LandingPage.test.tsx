import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { LandingPage } from "@/pages/LandingPage";

vi.mock("@/features/public/api", () => ({
  usePublicHouses: vi.fn(),
  usePublicRankings: vi.fn(),
}));

import { usePublicHouses, usePublicRankings } from "@/features/public/api";

const HOUSES = [
  { id: 1, name: "Java", color_hex: "#4C2A72", motto: null, description: null },
  { id: 2, name: "Python", color_hex: "#2E2A17", motto: null, description: null },
  { id: 3, name: "Perl", color_hex: "#6B1220", motto: null, description: null },
];

const RANKINGS = [
  { rank: 1, house_id: 1, name: "Java", total_points: 120 },
  { rank: 2, house_id: 2, name: "Python", total_points: 90 },
  { rank: 3, house_id: 3, name: "Perl", total_points: 60 },
];

function mockQueries({
  houses = HOUSES,
  rankings = RANKINGS,
  isError = false,
}: {
  houses?: typeof HOUSES;
  rankings?: typeof RANKINGS;
  isError?: boolean;
} = {}) {
  vi.mocked(usePublicHouses).mockReturnValue({
    data: isError ? undefined : houses,
    isPending: false,
    isError,
    isSuccess: !isError,
    error: isError ? new Error("Network error") : null,
    refetch: vi.fn(),
  } as never);

  vi.mocked(usePublicRankings).mockReturnValue({
    data: isError ? undefined : rankings,
    isPending: false,
    isError,
    isSuccess: !isError,
    error: isError ? new Error("Network error") : null,
    refetch: vi.fn(),
  } as never);
}

function renderLandingPage() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <LandingPage />
    </MemoryRouter>,
  );
}

describe("LandingPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the hero, the three houses and the standings from the API", () => {
    mockQueries();
    renderLandingPage();

    expect(
      screen.getByRole("heading", { level: 1, name: /every house\. every event\./i }),
    ).toBeInTheDocument();

    expect(screen.getByRole("heading", { name: /the three houses/i })).toBeInTheDocument();
    expect(screen.getAllByText("Java House").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Python House").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Perl House").length).toBeGreaterThan(0);

    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "120" })).toBeInTheDocument();
  });

  it("keeps the marketing content when the public endpoints fail", () => {
    mockQueries({ isError: true });
    renderLandingPage();

    expect(screen.getByText(/houses could not be loaded/i)).toBeInTheDocument();
    expect(screen.getByText(/standings are unavailable/i)).toBeInTheDocument();
    // The feature copy is not API-derived, so it stays visible.
    expect(screen.getByRole("heading", { name: /what the system covers/i })).toBeInTheDocument();
  });
});
