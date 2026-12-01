import { HouseBadge } from "../components/HouseBadge";
import { houseBrand } from "../components/branding";
import { useEffect, useState, type FormEvent } from "react";
import type {
  DesktopAttendanceReport,
  DesktopAttendanceReportQuery,
  DesktopEvent,
  DesktopHouse,
  DesktopMembershipReport,
  DesktopMembershipReportQuery,
} from "../../../shared/api";
import { allPages } from "../../../shared/allPages";
import { AiSummaryPanel } from "../components/AiSummaryPanel";

type ReportTab = "membership" | "attendance";

function message(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function localDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function ReportsPage() {
  const [tab, setTab] = useState<ReportTab>("membership");
  const [houses, setHouses] = useState<DesktopHouse[]>([]);
  const [events, setEvents] = useState<DesktopEvent[]>([]);
  const [membership, setMembership] = useState<DesktopMembershipReport | null>(null);
  const [attendance, setAttendance] = useState<DesktopAttendanceReport | null>(null);
  const [membershipQuery, setMembershipQuery] = useState<DesktopMembershipReportQuery>({
    page: 1,
    per_page: 25,
  });
  const [houseId, setHouseId] = useState("");
  const [course, setCourse] = useState("");
  const [yearLevel, setYearLevel] = useState("");
  const [from, setFrom] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 30);
    return localDate(date);
  });
  const [to, setTo] = useState(() => localDate(new Date()));
  const [attendanceHouseId, setAttendanceHouseId] = useState("");
  const [eventId, setEventId] = useState("");
  const [method, setMethod] = useState<"" | "qr_geofence" | "manual">("");
  const [loading, setLoading] = useState(false);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setOptionsLoading(true);
    void Promise.all([window.desktop.listHouses(1), allPages((page) => window.desktop.listEvents({ page }))])
      .then(([houseResult, eventRows]) => {
        if (!active) return;
        setHouses(houseResult.data);
        setEvents(eventRows);
      })
      .catch((requestError: unknown) => {
        if (active) setError(message(requestError, "Report filters could not be loaded."));
      })
      .finally(() => {
        if (active) setOptionsLoading(false);
      });
    return () => { active = false; };
  }, []);

  async function loadMembership(query: DesktopMembershipReportQuery) {
    setLoading(true);
    setError(null);
    try {
      const report = await window.desktop.getMembershipReport(query);
      setMembershipQuery(query);
      setMembership(report);
    } catch (requestError) {
      setError(message(requestError, "The membership report could not be loaded."));
    } finally {
      setLoading(false);
    }
  }

  function submitMembership(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query: DesktopMembershipReportQuery = { page: 1, per_page: 25 };
    if (houseId) query.house_id = Number(houseId);
    if (course.trim()) query.course = course.trim();
    if (yearLevel) query.year_level = Number(yearLevel);
    void loadMembership(query);
  }

  async function loadAttendance(query: DesktopAttendanceReportQuery) {
    setLoading(true);
    setError(null);
    try {
      setAttendance(await window.desktop.getAttendanceReport(query));
    } catch (requestError) {
      setError(message(requestError, "The attendance report could not be loaded."));
    } finally {
      setLoading(false);
    }
  }

  function submitAttendance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (from > to) {
      setError("The start date must be on or before the end date.");
      return;
    }
    const start = new Date(`${from}T00:00:00Z`);
    const end = new Date(`${to}T00:00:00Z`);
    if ((end.getTime() - start.getTime()) / 86_400_000 > 365) {
      setError("Report windows are limited to 365 days.");
      return;
    }
    const query: DesktopAttendanceReportQuery = { from, to };
    if (attendanceHouseId) query.house_id = Number(attendanceHouseId);
    if (eventId) query.event_id = Number(eventId);
    if (method) query.method = method;
    void loadAttendance(query);
  }

  return (
    <section className="module-page" aria-labelledby="reports-title">
      <header className="module-heading">
        <div>
          <h1 id="reports-title">Reports</h1>
          <p className="module-description">Read-only snapshots derived from current membership and attendance records.</p>
        </div>
      </header>
      {error && <p className="module-error" role="alert">{error}</p>}
      <AiSummaryPanel key={tab} kind={tab} />
      <nav className="module-tabs" aria-label="Report types">
        <button type="button" className={tab === "membership" ? "is-active" : ""} aria-current={tab === "membership" ? "page" : undefined} onClick={() => setTab("membership")}>Membership</button>
        <button type="button" className={tab === "attendance" ? "is-active" : ""} aria-current={tab === "attendance" ? "page" : undefined} onClick={() => setTab("attendance")}>Attendance</button>
      </nav>

      {tab === "membership" && (
        <>
          <form className="report-filters" onSubmit={submitMembership}>
            <label>House<select value={houseId} onChange={(event) => setHouseId(event.target.value)}><option value="">All houses</option>{houses.map((house) => <option key={house.id} value={house.id}>{house.name}</option>)}</select></label>
            <label>Course<input maxLength={100} value={course} onChange={(event) => setCourse(event.target.value)} /></label>
            <label>Year level<select value={yearLevel} onChange={(event) => setYearLevel(event.target.value)}><option value="">All levels</option>{[1, 2, 3, 4, 5, 6, 7].map((level) => <option key={level} value={level}>{level}</option>)}</select></label>
            <button className="primary-button" type="submit" disabled={loading || optionsLoading}>{loading ? "Loading…" : "Run report"}</button>
          </form>
          {!membership && <p className="module-state">{optionsLoading ? "Loading report filters…" : "Set optional filters and run the membership report."}</p>}
          {membership && (
            <>
              <p className="report-generated">Generated {new Date(membership.meta.generated_at).toLocaleString()} · {membership.meta.total} active assigned students</p>
              <div className="report-summary-grid">
                {membership.meta.houses.map((house) => <article className="report-summary-card house-edge" key={house.house_id} style={{ borderTopColor: houseBrand(house.name)?.color }}><span>{house.name}</span><strong>{house.members}</strong><small>active members</small></article>)}
              </div>
              <div className="student-table-wrap">
                <table className="student-table">
                  <thead><tr><th>Student</th><th>Student number</th><th>Course</th><th>Year</th><th>House</th></tr></thead>
                  <tbody>{membership.data.map((student) => <tr key={student.id}><td>{student.full_name}</td><td>{student.student_number}</td><td>{student.course}</td><td>{student.year_level}</td><td>{student.house?.house_name ? <HouseBadge name={student.house.house_name} /> : "Unassigned"}</td></tr>)}</tbody>
                </table>
              </div>
              {membership.data.length === 0 && <p className="module-state">No active assigned students match these filters.</p>}
              <div className="student-pagination">
                <span>Page {membership.meta.current_page} of {membership.meta.last_page}</span>
                <div>
                  <button className="quiet-button" type="button" disabled={loading || membership.meta.current_page <= 1} onClick={() => void loadMembership({ ...membershipQuery, page: membershipQuery.page - 1 })}>Previous</button>
                  <button className="quiet-button" type="button" disabled={loading || membership.meta.current_page >= membership.meta.last_page} onClick={() => void loadMembership({ ...membershipQuery, page: membershipQuery.page + 1 })}>Next</button>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {tab === "attendance" && (
        <>
          <form className="report-filters" onSubmit={submitAttendance}>
            <label>From<input type="date" required value={from} onChange={(event) => setFrom(event.target.value)} /></label>
            <label>To<input type="date" required value={to} onChange={(event) => setTo(event.target.value)} /></label>
            <label>House<select value={attendanceHouseId} onChange={(event) => setAttendanceHouseId(event.target.value)}><option value="">All houses</option>{houses.map((house) => <option key={house.id} value={house.id}>{house.name}</option>)}</select></label>
            <label>Event<select value={eventId} onChange={(event) => setEventId(event.target.value)}><option value="">All events</option>{events.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
            <label>Check-in method<select value={method} onChange={(event) => setMethod(event.target.value as typeof method)}><option value="">All methods</option><option value="qr_geofence">QR check-in</option><option value="manual">Manual</option></select></label>
            <button className="primary-button" type="submit" disabled={loading || optionsLoading}>{loading ? "Loading…" : "Run report"}</button>
          </form>
          {!attendance && <p className="module-state">{optionsLoading ? "Loading report filters…" : "Choose a bounded date range and run the attendance report."}</p>}
          {attendance && (
            <>
              <p className="report-generated">Generated {new Date(attendance.generated_at).toLocaleString()} · {new Date(attendance.range.from).toLocaleDateString()} – {new Date(attendance.range.to).toLocaleDateString()}</p>
              <div className="report-summary-grid">
                <article className="report-summary-card"><span>Events with check-ins</span><strong>{attendance.summary.events}</strong></article>
                <article className="report-summary-card"><span>Attendance records</span><strong>{attendance.summary.records}</strong></article>
              </div>
              <div className="module-subheading"><h2>Check-ins by house</h2></div>
              {attendance.per_house.length === 0 ? <p className="module-state">No attendance records match this range and filters.</p> : <div className="student-table-wrap"><table className="student-table"><thead><tr><th>House</th><th>Check-ins</th></tr></thead><tbody>{attendance.per_house.map((house) => <tr key={house.house_id}><td><HouseBadge name={house.name} /></td><td>{house.records}</td></tr>)}</tbody></table></div>}
              <div className="module-subheading report-events-heading"><h2>Event details</h2></div>
              {attendance.events.map((item) => (
                <article className="report-event-card" key={item.event_id}>
                  <div className="report-event-heading"><div><h3>{item.title}</h3><span>{new Date(item.starts_at).toLocaleString()} · {item.status}</span></div><strong>{item.records} records · {item.distinct_students} students</strong></div>
                  {item.houses.length > 0 && <div className="student-table-wrap"><table className="student-table"><thead><tr><th>House</th><th>Present</th><th>Expected at event</th><th>Rate</th></tr></thead><tbody>{item.houses.map((house) => <tr key={house.house_id}><td><HouseBadge name={house.name} /></td><td>{house.present}</td><td>{house.expected_members}</td><td>{house.attendance_rate_pct === null ? "—" : `${house.attendance_rate_pct}%`}</td></tr>)}</tbody></table></div>}
                </article>
              ))}
            </>
          )}
        </>
      )}
    </section>
  );
}
