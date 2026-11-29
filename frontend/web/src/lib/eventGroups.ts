import { formatMonthYear } from "@/lib/format";

interface Groupable {
  starts_at: string | null;
  status: string;
}

export interface EventGroup<T> {
  label: string;
  live: boolean;
  events: T[];
}

/** Live events first, then one group per Manila calendar month, latest first unless asked. */
export function groupEvents<T extends Groupable>(
  events: readonly T[],
  { soonestFirst = false }: { soonestFirst?: boolean } = {},
): EventGroup<T>[] {
  const direction = soonestFirst ? 1 : -1;
  const ordered = [...events].sort(
    (a, b) => direction * (a.starts_at ?? "").localeCompare(b.starts_at ?? ""),
  );
  const groups: EventGroup<T>[] = [];
  const live = ordered.filter((event) => event.status === "ongoing");
  if (live.length > 0) groups.push({ label: "Happening now", live: true, events: live });

  for (const event of ordered) {
    if (event.status === "ongoing") continue;
    const label = event.starts_at ? formatMonthYear(event.starts_at) : "Date to be set";
    const group = groups.find((candidate) => !candidate.live && candidate.label === label);
    if (group) group.events.push(event);
    else groups.push({ label, live: false, events: [event] });
  }
  return groups;
}
