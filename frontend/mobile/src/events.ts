import { api } from './api';
import type { EventItem } from './types';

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