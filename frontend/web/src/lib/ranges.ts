/**
 * Relative date windows for filter rows.
 *
 * Every window is anchored to *now* and expressed as a UTC instant, because the
 * API compares against UTC timestamp columns. Rendering these as day counts
 * (rather than date pickers) keeps the common case one tap and avoids the
 * timezone-shift bug that a bare `YYYY-MM-DD` would introduce.
 */

export type RangePreset = "7d" | "30d" | "90d" | "all";

export const RANGE_OPTIONS: ReadonlyArray<{ value: RangePreset; label: string }> = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "all", label: "All time" },
];

const DAY_MS = 86_400_000;

/** ISO instant `days` ago, or `undefined` for the unbounded window. */
export function rangeFrom(preset: RangePreset): string | undefined {
  if (preset === "all") return undefined;
  const days = Number.parseInt(preset, 10);
  return new Date(Date.now() - days * DAY_MS).toISOString();
}

/** ISO instant for the end of the window (now, truncated to whole seconds). */
export function rangeTo(): string {
  const now = new Date();
  now.setMilliseconds(0);
  return now.toISOString();
}

/** Start of the current year in UTC — the default reporting window. */
export function startOfYearIso(): string {
  return new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1)).toISOString();
}
