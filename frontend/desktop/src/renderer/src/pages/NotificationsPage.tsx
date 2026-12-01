import { useCallback, useEffect, useState } from "react";
import type { DesktopNotification } from "../../../shared/api";

interface NotificationsPageProps {
  /** Tells the app how many notices are still unread, for the menu badge. */
  onUnreadChange: (count: number) => void;
}

const PAGE_SIZE = 20;

/** The administrator's own inbox: notices from announcements, events and points. */
export function NotificationsPage({ onUnreadChange }: NotificationsPageProps) {
  const [rows, setRows] = useState<DesktopNotification[]>([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await window.desktop.listNotifications({ page, per_page: PAGE_SIZE, unread: unreadOnly || undefined });
      setRows(result.data);
      setLastPage(Math.max(1, result.meta.last_page));
      setUnread(result.meta.unread_count);
      onUnreadChange(result.meta.unread_count);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Notifications could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [page, unreadOnly, onUnreadChange]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(work: () => Promise<unknown>, fallback: string) {
    setBusy(true);
    setError(null);
    try {
      await work();
      await load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : fallback);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="module-page" aria-labelledby="notifications-title">
      <header className="module-heading">
        <div>
          <h1 id="notifications-title">Notifications</h1>
          <p className="module-description">Notices for you. {unread === 0 ? "You are up to date." : `${unread} unread.`}</p>
        </div>
        <button
          className="quiet-button"
          type="button"
          disabled={busy || unread === 0}
          onClick={() => void act(() => window.desktop.markAllNotificationsRead(), "The notifications could not be updated.")}
        >
          Mark all read
        </button>
      </header>

      <div className="announcement-filters" role="group" aria-label="Show">
        <button className={unreadOnly ? "quiet-button" : "primary-button"} type="button" aria-pressed={!unreadOnly} onClick={() => { setUnreadOnly(false); setPage(1); }}>All</button>
        <button className={unreadOnly ? "primary-button" : "quiet-button"} type="button" aria-pressed={unreadOnly} onClick={() => { setUnreadOnly(true); setPage(1); }}>Unread</button>
      </div>

      {error && <p className="module-error" role="alert">{error}</p>}
      {loading && rows.length === 0 ? <p className="module-state" role="status">Loading notifications…</p> : rows.length === 0 && !error ? (
        <p className="module-state">{unreadOnly ? "No unread notifications." : "No notifications yet."}</p>
      ) : (
        <>
          <div className="announcement-list">
            {rows.map((row) => (
              <article className={`announcement-card${row.is_read ? "" : " notification-unread"}`} key={row.id}>
                <div className="announcement-card-heading">
                  <div>
                    <h2>{row.title}</h2>
                    <p>{row.created_at ? new Date(row.created_at).toLocaleString() : ""}</p>
                  </div>
                  <span className={`user-status ${row.is_read ? "user-status-deactivated" : "user-status-active"}`}>{row.is_read ? "Read" : "Unread"}</span>
                </div>
                {row.body && <p className="announcement-preview">{row.body}</p>}
                {!row.is_read && (
                  <div className="announcement-card-footer">
                    <span />
                    <div className="announcement-actions">
                      <button className="quiet-button" type="button" disabled={busy} onClick={() => void act(() => window.desktop.markNotificationRead(row.id), "The notification could not be updated.")}>Mark read</button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
          <div className="student-pagination">
            <span>Page {page} of {lastPage}</span>
            <div>
              <button className="quiet-button" type="button" disabled={loading || page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
              <button className="quiet-button" type="button" disabled={loading || page >= lastPage} onClick={() => setPage((value) => value + 1)}>Next</button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
