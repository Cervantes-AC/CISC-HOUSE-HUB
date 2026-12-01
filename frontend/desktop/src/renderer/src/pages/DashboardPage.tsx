import { useEffect, useState } from "react";
import type { DesktopEvent, DesktopPermission, DesktopRanking } from "../../../shared/api";
import { standingsHeadline } from "../../../shared/standings";
import { HouseStandards } from "../components/HouseStandards";

interface DashboardPageProps {
  permissions: DesktopPermission[];
  onOpen: (section: string) => void;
}

type Part<T> = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; value: T };

const loading = { state: "loading" } as const;

function failure(error: unknown, fallback: string): { state: "error"; message: string } {
  return { state: "error", message: error instanceof Error && error.message ? error.message : fallback };
}

/** Each part loads on its own, so one failure leaves the rest of the overview usable. */
export function DashboardPage({ permissions, onOpen }: DashboardPageProps) {
  const canPoints = permissions.includes("points.view");
  const canEvents = permissions.includes("events.view");
  const canUsers = permissions.includes("users.view");

  const [rankings, setRankings] = useState<Part<DesktopRanking[]>>(loading);
  const [events, setEvents] = useState<Part<DesktopEvent[]>>(loading);
  const [pending, setPending] = useState<Part<number>>(loading);
  const [unread, setUnread] = useState<Part<number>>(loading);

  useEffect(() => {
    let active = true;
    const run = <T,>(load: () => Promise<T>, set: (part: Part<T>) => void, fallback: string) => {
      load().then(
        (value) => active && set({ state: "ready", value }),
        (error) => active && set(failure(error, fallback)),
      );
    };
    if (canPoints) run(() => window.desktop.listRankings(), setRankings, "Standings could not be loaded.");
    if (canEvents) {
      run(async () => (await window.desktop.listEvents({ page: 1 })).data, setEvents, "Events could not be loaded.");
    }
    if (canUsers) {
      run(
        async () => (await window.desktop.listUsers({ page: 1, per_page: 1, account_status: "pending" })).meta.total,
        setPending,
        "Pending accounts could not be loaded.",
      );
    }
    run(
      async () => (await window.desktop.listNotifications({ page: 1, per_page: 1 })).meta.unread_count,
      setUnread,
      "Notifications could not be loaded.",
    );
    return () => {
      active = false;
    };
  }, [canPoints, canEvents, canUsers]);

  const live = events.state === "ready" ? events.value.filter((event) => event.status === "ongoing") : [];
  const coming =
    events.state === "ready"
      ? events.value
          .filter((event) => event.status === "scheduled" && Date.parse(event.ends_at) >= Date.now())
          .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))
          .slice(0, 5)
      : [];

  return (
    <section className="module-page" aria-labelledby="dashboard-title">
      <header className="module-heading">
        <div>
          <h1 id="dashboard-title">Dashboard</h1>
          <p className="module-description">House standings, what is happening now, and what needs your attention.</p>
        </div>
      </header>

      <div className="dashboard-actions">
        {unread.state === "ready" && (
          <button className="quiet-button" type="button" onClick={() => onOpen("notifications")}>
            {unread.value === 0 ? "No unread notifications" : `${unread.value} unread ${unread.value === 1 ? "notification" : "notifications"}`}
          </button>
        )}
        {unread.state === "error" && <p className="module-error" role="alert">{unread.message}</p>}
        {pending.state === "ready" && pending.value > 0 && (
          <button className="primary-button" type="button" onClick={() => onOpen("users")}>
            {pending.value} {pending.value === 1 ? "account" : "accounts"} waiting for approval
          </button>
        )}
        {pending.state === "error" && <p className="module-error" role="alert">{pending.message}</p>}
      </div>

      {canPoints && (
        <div className="dashboard-block">
          {rankings.state === "loading" && <p className="module-state" role="status">Loading standings…</p>}
          {rankings.state === "error" && <p className="module-error" role="alert">{rankings.message}</p>}
          {rankings.state === "ready" && (
            <>
              <h2>{standingsHeadline(rankings.value).title}</h2>
              <p className="module-description">{standingsHeadline(rankings.value).detail}</p>
              <HouseStandards rows={rankings.value} />
            </>
          )}
        </div>
      )}

      {canEvents && (
        <div className="dashboard-block">
          {events.state === "loading" && <p className="module-state" role="status">Loading events…</p>}
          {events.state === "error" && <p className="module-error" role="alert">{events.message}</p>}
          {events.state === "ready" && (
            <>
              <h2>Happening now</h2>
              {live.length === 0 ? <p className="module-state">No event is live right now.</p> : (
                <ul className="dashboard-events">
                  {live.map((event) => (
                    <li key={event.id}><strong>{event.title}</strong><span>{event.venue_name} · until {new Date(event.ends_at).toLocaleTimeString()}</span></li>
                  ))}
                </ul>
              )}
              <h2>Coming up</h2>
              {coming.length === 0 ? <p className="module-state">No upcoming events.</p> : (
                <ul className="dashboard-events">
                  {coming.map((event) => (
                    <li key={event.id}><strong>{event.title}</strong><span>{event.venue_name} · {new Date(event.starts_at).toLocaleString()}</span></li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
