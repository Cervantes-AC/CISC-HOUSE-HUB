import type { DesktopRanking as RankingRow } from "./api";

/** Shortest a banner may be, so its crest, name and points always fit. */
const MIN_RATIO = 0.6;
const PLACES = ["First", "Second", "Third", "Fourth", "Fifth"];

const points = (n: number) => `${n} ${Math.abs(n) === 1 ? "point" : "points"}`;

function joinNames(rows: RankingRow[]): string {
  const names = rows.map((row) => row.name);
  return names.length < 3
    ? names.join(" and ")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** No one has earned or lost a point: there is no leader to name. */
const isBlank = (rows: RankingRow[]) => rows.every((row) => row.total_points === 0);

/** Every house sharing the highest total. */
export function leadersOf(rows: RankingRow[]): RankingRow[] {
  if (rows.length === 0 || isBlank(rows)) return [];
  const best = Math.max(...rows.map((row) => row.total_points));
  return rows.filter((row) => row.total_points === best);
}

export function standingsHeadline(rows: RankingRow[]): { title: string; detail: string } {
  if (rows.length === 0) return { title: "No houses yet", detail: "" };

  const leaders = leadersOf(rows);
  if (leaders.length === 0) {
    return { title: "No points awarded yet", detail: "Standings appear once a house earns points." };
  }

  const best = leaders[0].total_points;
  const score = leaders.length > 1 ? `${points(best)} each.` : `${points(best)}.`;

  if (leaders.length === rows.length && rows.length > 1) {
    const count = rows.length === 3 ? "three" : String(rows.length);
    return { title: `All ${count} houses are tied`, detail: score };
  }

  const title =
    leaders.length === 1 ? `${leaders[0].name} leads` : `${joinNames(leaders)} are tied for first`;
  const rest = rows.filter((row) => row.total_points < best);
  if (rest.length === 0) return { title, detail: score };

  const second = Math.max(...rest.map((row) => row.total_points));
  const chasers = rest.filter((row) => row.total_points === second);
  const verb = chasers.length === 1 ? "is" : "are";
  return { title, detail: `${score} ${joinNames(chasers)} ${verb} ${best - second} behind.` };
}

export function placeLabel(row: RankingRow, rows: RankingRow[]): string {
  if (isBlank(rows)) return "No points yet";
  const ahead = rows.filter((other) => other.total_points > row.total_points).length;
  const name = PLACES[ahead] ?? `${ahead + 1}th`;
  const shared = rows.filter((other) => other.total_points === row.total_points).length > 1;
  return shared ? `Tied ${name.toLowerCase()}` : name;
}

/** Banner length relative to the leader's. */
export function bannerRatio(total: number, rows: RankingRow[]): number {
  const best = Math.max(0, ...rows.map((row) => row.total_points));
  return best === 0 ? MIN_RATIO : Math.max(MIN_RATIO, total / best);
}
