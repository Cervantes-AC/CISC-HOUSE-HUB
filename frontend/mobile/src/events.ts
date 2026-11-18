import { api } from './api';
import type { EventItem, QrToken } from './types';

/** Scheduled or ongoing events for one house (or all houses if none), soonest first. */
export async function loadUpcomingEvents(houseId: number | null): Promise<EventItem[]> {
  const query = houseId ? `?house_id=${houseId}&per_page=50` : '?per_page=50';
  const events = await api<EventItem[]>(`/events${query}`);
  const now = Date.now();

  return events
    .filter(
      (e) =>
        (e.status === 'scheduled' || e.status === 'ongoing') &&
        new Date(e.ends_at).getTime() >= now,
    )
    .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
}


/**
 * Is check-in open for this event right now? Uses the check-in window if the
 * event has one, otherwise the event's own start and end. Only a guess to help
 * the student pick the event: the server makes the real decision.
 */
export function isOpenNow(event: EventItem, now: number = Date.now()): boolean {
  if (event.status !== 'scheduled' && event.status !== 'ongoing') return false;
  const opens = new Date(event.checkin_opens_at ?? event.starts_at).getTime();
  const closes = new Date(event.checkin_closes_at ?? event.ends_at).getTime();
  return now >= opens && now <= closes;
}
/** The current rotating check-in code for an event. Officers only; the server refuses anyone else. */
export function loadQrToken(eventId: number): Promise<QrToken> {
  return api<QrToken>(`/events/${eventId}/qr-token`);
}