import { useCallback, useEffect, useState } from "react";
import type { DesktopAnalytics } from "../../../shared/api";
import { AiSummaryPanel } from "../components/AiSummaryPanel";
import { HouseBadge } from "../components/HouseBadge";
import { houseBrand } from "../components/branding";

const PERIODS = [
  { value: 7, label: "Last 7 days" },
  { value: 30, label: "Last 30 days" },
  { value: 90, label: "Last 90 days" },
  { value: 365, label: "Last year" },
] as const;

const METHOD_LABEL: Record<string, string> = { qr_geofence: "QR with location", manual: "Recorded by hand" };

/** A bar whose length is value out of max. The figure is always printed beside it. */
function Bar({ value, max, color }: { value: number; max: number; color?: string }) {
  const width = max > 0 && value > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;
  return (
    <span className="analytics-bar" aria-hidden="true">
      <span style={{ width: `${width}%`, backgroundColor: color }} />
    </span>
  );
}

/** Administrator analytics: how the houses compare over a chosen period. */
export function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<DesktopAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await window.desktop.getAnalytics({ days }));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Analytics could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    void load();
  }, [load]);

  const maxCheckIns = data ? Math.max(0, ...data.houses.map((h) => h.check_ins)) : 0;
  const maxPoints = data ? Math.max(0, ...data.houses.map((h) => Math.abs(h.points))) : 0;
  const maxWeek = data ? Math.max(0, ...data.weekly_check_ins.map((w) => w.check_ins)) : 0;

  return (
    <section className="module-page" aria-labelledby="analytics-title">
      <header className="module-heading">
        <div>
          <h1 id="analytics-title">Analytics</h1>
          <p className="module-description">How the houses compare: turnout, points and check-in problems.</p>
        </div>
        <label className="analytics-period">
          Period
          <select value={days} disabled={loading} onChange={(event) => setDays(Number(event.target.value))}>
            {PERIODS.map((period) => <option key={period.value} value={period.value}>{period.label}</option>)}
          </select>
        </label>
      </header>

      {loading && <p className="module-state" role="status">Loading analytics…</p>}
      {error && (
        <div>
          <p className="module-error" role="alert">{error}</p>
          <button className="quiet-button" type="button" onClick={() => void load()}>Try again</button>
        </div>
      )}

      {data && !loading && !error && (
        <>
          <div className="report-summary-grid">
            <article className="report-summary-card"><span>Active members</span><strong>{data.totals.members}</strong></article>
            <article className="report-summary-card"><span>Events</span><strong>{data.totals.events}</strong></article>
            <article className="report-summary-card"><span>Check-ins</span><strong>{data.totals.check_ins}</strong></article>
            <article className="report-summary-card"><span>Points awarded</span><strong>{data.totals.points}</strong></article>
            <article className="report-summary-card">
              <span>Rejected check-ins</span>
              <strong>{data.totals.check_in_attempts > 0 ? `${((data.totals.rejected_attempts / data.totals.check_in_attempts) * 100).toFixed(1)}%` : "none"}</strong>
              <small>{data.totals.rejected_attempts} of {data.totals.check_in_attempts} attempts</small>
            </article>
          </div>

          <div className="module-subheading"><h2>House comparison</h2></div>
          <div className="student-table-wrap">
            <table className="student-table">
              <caption className="sr-only">Members, check-ins, participation and points for each house</caption>
              <thead><tr><th>House</th><th>Members</th><th>Check-ins</th><th>Took part</th><th>Points</th></tr></thead>
              <tbody>
                {data.houses.map((h) => {
                  const color = houseBrand(h.name)?.color;
                  return (
                    <tr key={h.house_id}>
                      <td><HouseBadge name={h.name} /></td>
                      <td>{h.members}</td>
                      <td>{h.check_ins}<Bar value={h.check_ins} max={maxCheckIns} color={color} /></td>
                      <td>{h.participation_pct === null ? "No members" : `${h.participation_pct}%`}</td>
                      <td>{h.points}<Bar value={Math.abs(h.points)} max={maxPoints} color={color} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="report-generated">"Took part" is the share of a house's active members who checked in at least once in this period.</p>

          <div className="module-subheading"><h2>Check-ins per week</h2></div>
          {data.weekly_check_ins.length === 0 ? <p className="module-state">No check-ins in this period.</p> : (
            <ul className="analytics-weeks">
              {data.weekly_check_ins.map((w) => (
                <li key={w.week}><span>Week of {new Date(w.week).toLocaleDateString()}</span><Bar value={w.check_ins} max={maxWeek} /><strong>{w.check_ins}</strong></li>
              ))}
            </ul>
          )}

          <div className="module-subheading"><h2>Best attended events</h2></div>
          {data.top_events.length === 0 ? <p className="module-state">No check-ins in this period.</p> : (
            <ol className="analytics-list">
              {data.top_events.map((e) => <li key={e.event_id}><span>{e.title}</span><strong>{e.check_ins} check-ins</strong></li>)}
            </ol>
          )}

          <div className="module-subheading"><h2>How students checked in</h2></div>
          {Object.keys(data.methods).length === 0 ? <p className="module-state">No check-ins in this period.</p> : (
            <ul className="analytics-list">
              {Object.entries(data.methods).map(([method, count]) => <li key={method}><span>{METHOD_LABEL[method] ?? method}</span><strong>{count}</strong></li>)}
            </ul>
          )}

          <div className="module-subheading"><h2>Why check-ins were rejected</h2></div>
          {data.rejections.length === 0 ? <p className="module-state">No rejected check-ins in this period.</p> : (
            <ul className="analytics-list">
              {data.rejections.map((r) => <li key={r.reason}><span>{r.reason.replace(/_/g, " ")}</span><strong>{r.count}</strong></li>)}
            </ul>
          )}

          <AiSummaryPanel kind="analytics" days={days} />
        </>
      )}
    </section>
  );
}
