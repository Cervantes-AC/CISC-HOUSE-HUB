// The server sends UTC; the school is in Manila (UTC+8, no daylight saving).
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;

function toManila(iso: string | null): Date | null {
  if (!iso) return null;
  const time = new Date(iso).getTime();
  return Number.isNaN(time) ? null : new Date(time + MANILA_OFFSET_MS);
}

function clock(d: Date): string {
  const hours = d.getUTCHours();
  const minutes = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hours % 12 || 12}:${minutes} ${hours >= 12 ? 'PM' : 'AM'}`;
}

/** e.g. "Fri, Nov 6 · 2:00 PM" */
export function formatDateTime(iso: string | null): string {
  const d = toManila(iso);
  if (!d) return '';
  return `${DAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()} · ${clock(d)}`;
}

/** e.g. "Nov 6" */
export function formatDate(iso: string | null): string {
  const d = toManila(iso);
  if (!d) return '';
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** e.g. "2:00 PM – 5:00 PM" */
export function formatTimeRange(startIso: string, endIso: string): string {
  const s = toManila(startIso);
  const e = toManila(endIso);
  if (!s || !e) return '';
  return `${clock(s)} – ${clock(e)}`;
}
/** The date block on an event row, e.g. { day: "6", month: "Nov" }. */
export function formatDayParts(iso: string | null): { day: string; month: string } | null {
  const d = toManila(iso);
  return d ? { day: String(d.getUTCDate()), month: MONTHS[d.getUTCMonth()] } : null;
}
