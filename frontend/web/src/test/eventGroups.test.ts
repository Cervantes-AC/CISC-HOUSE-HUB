import { describe, expect, it } from "vitest";
import { groupEvents } from "@/lib/eventGroups";

const event = (id: number, starts_at: string, status = "scheduled") => ({ id, starts_at, status });
const shape = (groups: { label: string; events: { id: number }[] }[]) =>
  groups.map((group) => [group.label, group.events.map((e) => e.id)]);

describe("groupEvents", () => {
  // The API returns events in no set order, so the grouping must sort them itself.
  it("puts live events first, then the rest by month, latest first, whatever order they arrive in", () => {
    const rows = [
      event(2, "2026-12-05T09:00:00Z"),
      event(1, "2027-01-02T09:00:00Z"),
      event(3, "2026-12-12T09:00:00Z"),
      event(4, "2026-11-29T09:00:00Z", "ongoing"),
    ];
    expect(shape(groupEvents(rows))).toEqual([
      ["Happening now", [4]],
      ["January 2027", [1]],
      ["December 2026", [3, 2]],
    ]);
  });

  it("can order upcoming events soonest first", () => {
    const rows = [event(1, "2027-01-02T09:00:00Z"), event(2, "2026-12-05T09:00:00Z")];
    expect(shape(groupEvents(rows, { soonestFirst: true }))).toEqual([
      ["December 2026", [2]],
      ["January 2027", [1]],
    ]);
  });

  it("files an event under its Manila month and copes with a missing date", () => {
    // 16:30 UTC on 30 November is 00:30 on 1 December in Manila.
    expect(shape(groupEvents([event(1, "2026-11-30T16:30:00Z")]))).toEqual([["December 2026", [1]]]);
    expect(shape(groupEvents([{ id: 2, starts_at: null, status: "draft" }]))).toEqual([
      ["Date to be set", [2]],
    ]);
  });
});
