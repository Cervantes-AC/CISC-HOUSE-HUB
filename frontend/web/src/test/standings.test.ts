import { describe, expect, it } from "vitest";
import { bannerRatio, leadersOf, placeLabel, standingsHeadline } from "@/lib/standings";

const rows = (...totals: number[]) =>
  totals.map((total_points, i) => ({
    rank: 1,
    house_id: i + 1,
    name: ["Java", "Python", "Perl", "Ruby"][i],
    total_points,
  }));

describe("standingsHeadline", () => {
  it("names a sole leader and the gap to the next house", () => {
    expect(standingsHeadline(rows(195, 185, 170))).toEqual({
      title: "Java leads",
      detail: "195 points. Python is 10 behind.",
    });
  });

  it("names every house sharing first place", () => {
    expect(standingsHeadline(rows(195, 195, 170))).toEqual({
      title: "Java and Python are tied for first",
      detail: "195 points each. Perl is 25 behind.",
    });
  });

  it("handles a tie of all houses and a shared second place", () => {
    expect(standingsHeadline(rows(50, 50, 50))).toEqual({
      title: "All three houses are tied",
      detail: "50 points each.",
    });
    expect(standingsHeadline(rows(10, 1, 1))).toEqual({
      title: "Java leads",
      detail: "10 points. Python and Perl are 9 behind.",
    });
    expect(standingsHeadline(rows(1, 0, 0)).detail).toBe("1 point. Python and Perl are 1 behind.");
  });

  it("invents no leader before any points exist", () => {
    expect(standingsHeadline(rows(0, 0, 0)).title).toBe("No points awarded yet");
    expect(standingsHeadline([]).title).toBe("No houses yet");
    expect(leadersOf(rows(0, 0, 0))).toEqual([]);
    expect(leadersOf([])).toEqual([]);
  });
});

describe("placeLabel", () => {
  it("shares places between equal totals", () => {
    const table = rows(195, 195, 170, 10);
    expect(table.map((row) => placeLabel(row, table))).toEqual([
      "Tied first",
      "Tied first",
      "Third",
      "Fourth",
    ]);
    const level = rows(0, 0, 0);
    expect(placeLabel(level[0], level)).toBe("No points yet");
  });
});

describe("bannerRatio", () => {
  it("is proportional to the leader, with a floor that keeps the content readable", () => {
    const table = rows(195, 170, 20, -5);
    expect(bannerRatio(195, table)).toBe(1);
    expect(bannerRatio(170, table)).toBeCloseTo(170 / 195, 5);
    expect(bannerRatio(20, table)).toBe(0.6);
    expect(bannerRatio(-5, table)).toBe(0.6);
    expect(bannerRatio(0, rows(0, 0))).toBe(0.6);
    expect(bannerRatio(-1, rows(-1, -3))).toBe(0.6);
  });
});
