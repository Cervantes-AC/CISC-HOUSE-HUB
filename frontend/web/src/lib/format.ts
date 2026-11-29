/**
 * Date/time presentation for the web client.
 *
 * Every timestamp the API returns is ISO-8601 with an offset; the system
 * displays them in Asia/Manila (constraints.md §4) regardless of the viewer's
 * device timezone. Formatters are created once — `Intl` instances are
 * expensive to build and cheap to reuse.
 */

const TIME_ZONE = "Asia/Manila";

function makeFormatter(options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-PH", { timeZone: TIME_ZONE, ...options });
}

const dateFormatter = makeFormatter({ year: "numeric", month: "short", day: "numeric" });
const longDateFormatter = makeFormatter({
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});
const timeFormatter = makeFormatter({ hour: "numeric", minute: "2-digit" });
const monthFormatter = makeFormatter({ month: "short" });
const dayFormatter = makeFormatter({ day: "2-digit" });
const monthYearFormatter = makeFormatter({ month: "long", year: "numeric" });
const relativeFormatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function parse(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** `12 Mar 2026` */
export function formatDate(iso: string | null | undefined): string {
  const date = parse(iso);
  return date ? dateFormatter.format(date) : "—";
}

/** `Thursday, 12 March 2026` */
export function formatLongDate(iso: string | null | undefined): string {
  const date = parse(iso);
  return date ? longDateFormatter.format(date) : "—";
}

/** `2:30 PM` */
export function formatTime(iso: string | null | undefined): string {
  const date = parse(iso);
  return date ? timeFormatter.format(date) : "—";
}

/** `Mar` — for compact date chips. */
export function formatMonth(iso: string | null | undefined): string {
  const date = parse(iso);
  return date ? monthFormatter.format(date) : "—";
}

/** `12` — for compact date chips. */
export function formatDay(iso: string | null | undefined): string {
  const date = parse(iso);
  return date ? dayFormatter.format(date) : "—";
}

/** `2 hours ago`, `in 3 days` — nearest sensible unit. */
export function formatRelative(iso: string | null | undefined): string {
  const date = parse(iso);
  if (!date) return "—";

  const minutes = Math.round((date.getTime() - Date.now()) / 60_000);
  if (Math.abs(minutes) < 60) return relativeFormatter.format(minutes, "minute");

  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relativeFormatter.format(hours, "hour");

  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) return relativeFormatter.format(days, "day");

  const months = Math.round(days / 30);
  return relativeFormatter.format(months, "month");
}

/** `December 2026` */
export function formatMonthYear(iso: string | null | undefined): string {
  const date = parse(iso);
  return date ? monthYearFormatter.format(date) : "—";
}
