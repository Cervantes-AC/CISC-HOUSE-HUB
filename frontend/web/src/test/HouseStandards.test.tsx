import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HouseStandards } from "@/components/HouseStandards";

const ROWS = [
  { rank: 1, house_id: 1, name: "Java", total_points: 195 },
  { rank: 1, house_id: 2, name: "Python", total_points: 195 },
  { rank: 3, house_id: 4, name: "Ruby", total_points: -5 },
];

describe("HouseStandards", () => {
  it("shows each house's name, points, place, members and crest", () => {
    render(<HouseStandards rows={ROWS} members={{ 1: 236, 2: 1 }} />);
    const [java, python, ruby] = within(
      screen.getByRole("list", { name: "House standings" }),
    ).getAllByRole("listitem");

    expect(java).toHaveTextContent("Java");
    expect(java).toHaveTextContent("195");
    expect(java).toHaveTextContent("Tied first, 236 members");
    expect(python).toHaveTextContent("Tied first, 1 member");
    expect(within(java).getByRole("img", { name: "House Java crest" })).toBeInTheDocument();
    expect(ruby).toHaveTextContent("-5");
    expect(within(ruby).queryByRole("img")).not.toBeInTheDocument();
  });

  it("makes equal totals equal in length", () => {
    render(<HouseStandards rows={ROWS} />);
    const [java, python, ruby] = screen.getAllByRole("listitem");
    expect(java.style.getPropertyValue("--ratio")).toBe(python.style.getPropertyValue("--ratio"));
    expect(Number(ruby.style.getPropertyValue("--ratio"))).toBeLessThan(1);
  });
});
