// Form checks that mirror the server's rules, for quick feedback. The server still decides.

const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;
const pad = (n: number) => String(n).padStart(2, '0');

/** "2026-12-05 14:30" typed as Manila time -> the same instant in UTC, or null if it is not a real date. */
export function parseManilaDateTime(text: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const [year, month, day, hour, minute] = m.slice(1).map(Number);
  const local = Date.UTC(year, month - 1, day, hour, minute);
  const check = new Date(local);
  // Date.UTC rolls 31 February over to March; a real date comes back unchanged.
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day || hour > 23 || minute > 59) {
    return null;
  }
  return new Date(local - MANILA_OFFSET_MS).toISOString();
}

/** An instant shown the way parseManilaDateTime reads it: "2026-12-05 14:30". */
export function formatManilaInput(iso: string): string {
  const d = new Date(new Date(iso).getTime() + MANILA_OFFSET_MS);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

export type Built<T> = { ok: true; body: T } | { ok: false; errors: Record<string, string> };

export interface EventForm {
  title: string;
  venue: string;
  startsAt: string;
  endsAt: string;
  latitude: string;
  longitude: string;
  radius: string;
}

export interface EventBody {
  title: string;
  venue_name: string;
  house_ids: number[];
  starts_at: string;
  ends_at: string;
  venue_latitude?: number;
  venue_longitude?: number;
  geofence_radius_m?: number;
}

export function buildEventBody(form: EventForm, houseId: number): Built<EventBody> {
  const errors: Record<string, string> = {};
  const title = form.title.trim();
  const venue = form.venue.trim();
  if (title.length < 2 || title.length > 200) errors.title = 'Enter a title of 2 to 200 characters.';
  if (venue.length < 1 || venue.length > 200) errors.venue = 'Enter the venue.';

  const starts = parseManilaDateTime(form.startsAt);
  const ends = parseManilaDateTime(form.endsAt);
  if (!starts) errors.startsAt = 'Write the start as 2026-12-05 14:30.';
  if (!ends) errors.endsAt = 'Write the end as 2026-12-05 16:00.';
  if (starts && ends && Date.parse(ends) <= Date.parse(starts)) errors.endsAt = 'The end must be after the start.';

  const body: EventBody = { title, venue_name: venue, house_ids: [houseId], starts_at: starts ?? '', ends_at: ends ?? '' };

  const filled = [form.latitude, form.longitude, form.radius].filter((v) => v.trim() !== '');
  if (filled.length > 0 && filled.length < 3) {
    errors.geofence = 'Give all three: latitude, longitude and radius, or leave all three empty.';
  } else if (filled.length === 3) {
    const [lat, lon, radius] = [Number(form.latitude), Number(form.longitude), Number(form.radius)];
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) errors.latitude = 'Latitude is between -90 and 90.';
    if (!Number.isFinite(lon) || lon < -180 || lon > 180) errors.longitude = 'Longitude is between -180 and 180.';
    if (!Number.isInteger(radius) || radius < 10 || radius > 5000) errors.radius = 'The radius is a whole number between 10 and 5000 metres.';
    if (!errors.latitude && !errors.longitude && !errors.radius) {
      body.venue_latitude = lat;
      body.venue_longitude = lon;
      body.geofence_radius_m = radius;
    }
  }

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, body };
}

export interface AwardBody {
  house_id: number;
  event_id: number | null;
  rule_id: number | null;
  points: number;
  remarks: string;
}

export function buildAward(
  form: { points: string; remarks: string; eventId: number | null; ruleId: number | null },
  houseId: number,
): Built<AwardBody> {
  const errors: Record<string, string> = {};
  const points = Number(form.points);
  if (form.points.trim() === '' || !Number.isInteger(points) || points === 0) errors.points = 'Points must be a whole number, not zero.';
  const remarks = form.remarks.trim();
  if (remarks.length < 1 || remarks.length > 300) errors.remarks = 'Write a remark of up to 300 characters.';
  if (form.eventId === null && form.ruleId === null) errors.source = 'Choose an event or a point rule.';
  return Object.keys(errors).length > 0
    ? { ok: false, errors }
    : { ok: true, body: { house_id: houseId, event_id: form.eventId, rule_id: form.ruleId, points, remarks } };
}

export function checkReason(text: string): { ok: true; value: string } | { ok: false; error: string } {
  const value = text.trim();
  if (value.length < 1) return { ok: false, error: 'A reason is required.' };
  if (value.length > 300) return { ok: false, error: 'Keep the reason under 300 characters.' };
  return { ok: true, value };
}

export function buildAnnouncement(
  form: { title: string; body: string },
  houseId: number,
): Built<{ title: string; body: string; house_id: number }> {
  const errors: Record<string, string> = {};
  const title = form.title.trim();
  const body = form.body.trim();
  if (title.length < 1 || title.length > 200) errors.title = 'Enter a title of up to 200 characters.';
  if (body.length < 1) errors.body = 'Write the message.';
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, body: { title, body, house_id: houseId } };
}

export function checkPasswordChange(
  current: string,
  next: string,
  confirmation: string,
): { ok: true } | { ok: false; error: string } {
  if (!current) return { ok: false, error: 'Enter your current password.' };
  if (next.length < 8) return { ok: false, error: 'Use at least 8 characters.' };
  if (!/[A-Za-z]/.test(next)) return { ok: false, error: 'Include at least one letter.' };
  if (!/\d/.test(next)) return { ok: false, error: 'Include at least one number.' };
  if (next !== confirmation) return { ok: false, error: 'The passwords do not match.' };
  if (next === current) return { ok: false, error: 'Choose a password different from the current one.' };
  return { ok: true };
}
