import { HouseBadge } from "../components/HouseBadge";
import { houseBrand } from "../components/branding";
import { useEffect, useState, type FormEvent } from "react";
import type {
  DesktopAttendanceRecord,
  DesktopAttendanceSummary,
  DesktopEvent,
  DesktopStudent,
} from "../../../shared/api";
import { allPages } from "../../../shared/allPages";

interface AttendancePageProps {
  canManage: boolean;
}

function message(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function AttendancePage({ canManage }: AttendancePageProps) {
  const [events, setEvents] = useState<DesktopEvent[]>([]);
  const [students, setStudents] = useState<DesktopStudent[]>([]);
  const [eventId, setEventId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [reason, setReason] = useState("");
  const [records, setRecords] = useState<DesktopAttendanceRecord[]>([]);
  const [summary, setSummary] = useState<DesktopAttendanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [correction, setCorrection] = useState<DesktopAttendanceRecord | null>(null);
  const [correctionReason, setCorrectionReason] = useState("");

  useEffect(() => {
    let active = true;
    void Promise.all([
      allPages((page) => window.desktop.listEvents({ page })),
      allPages((page) => window.desktop.listStudents({ page, per_page: 100, is_active: true })),
    ]).then(([eventRows, studentRows]) => {
      if (!active) return;
      setEvents(eventRows);
      setStudents(studentRows);
      if (!eventId && eventRows.length) setEventId(String(eventRows[0].id));
      setLoading(false);
    }).catch((requestError: unknown) => {
      if (!active) return;
      setError(message(requestError, "Events and student options could not be loaded."));
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!eventId) {
      setRecords([]);
      setSummary(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    void Promise.all([
      window.desktop.listAttendance(Number(eventId)),
      window.desktop.getAttendanceSummary(Number(eventId)),
    ]).then(([recordResult, summaryResult]) => {
      if (!active) return;
      setRecords(recordResult.data);
      setSummary(summaryResult);
      setLoading(false);
    }).catch((requestError: unknown) => {
      if (!active) return;
      setError(message(requestError, "Attendance records could not be loaded."));
      setLoading(false);
    });
    return () => { active = false; };
  }, [eventId, reloadKey]);

  async function recordManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!eventId || !studentId || !reason.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await window.desktop.recordAttendance(Number(eventId), {
        student_id: Number(studentId),
        reason: reason.trim(),
      });
      setNotice("Manual attendance recorded and audit-logged.");
      setReason("");
      setStudentId("");
      setReloadKey((value) => value + 1);
    } catch (requestError) {
      setError(message(requestError, "Attendance could not be recorded."));
    } finally {
      setSaving(false);
    }
  }

  async function correctRecord() {
    if (!correction || !correctionReason.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await window.desktop.correctAttendance(correction.id, correctionReason.trim());
      setNotice("Attendance correction recorded in the audit trail.");
      setCorrection(null);
      setCorrectionReason("");
      setReloadKey((value) => value + 1);
    } catch (requestError) {
      setError(message(requestError, "Attendance could not be corrected."));
    } finally {
      setSaving(false);
    }
  }

  const selectedEvent = events.find((item) => item.id === Number(eventId));

  return (
    <section className="module-page" aria-labelledby="attendance-title">
      <header className="module-heading">
        <div>
          <p className="eyebrow">EVENT OPERATIONS</p>
          <h1 id="attendance-title">Attendance</h1>
          <p className="module-description">Review event check-ins and record or correct attendance with an audit reason.</p>
        </div>
      </header>
      {notice && <div className="module-notice" role="status"><span>{notice}</span><button type="button" aria-label="Dismiss notice" onClick={() => setNotice(null)}>×</button></div>}
      {error && <p className="module-error" role="alert">{error}</p>}

      <div className="student-toolbar attendance-toolbar">
        <label>
          Event
          <select value={eventId} disabled={loading && events.length === 0} onChange={(event) => setEventId(event.target.value)}>
            <option value="">Select an event</option>
            {events.map((item) => <option key={item.id} value={item.id}>{item.title} · {item.status}</option>)}
          </select>
        </label>
        {summary && <span className="attendance-total">{summary.total} check-ins</span>}
      </div>

      {summary && (
        <div className="attendance-summary" aria-label="Attendance by house">
          {selectedEvent?.houses?.map((house) => {
            const count = summary.by_house.find((row) => row.house_id === house.id)?.present ?? 0;
            return <div key={house.id} style={{ borderLeftColor: houseBrand(house.name)?.color ?? house.color_hex }}><span>{house.name}</span><strong>{count}</strong></div>;
          })}
        </div>
      )}

      {canManage && eventId && (
        <form className="student-form attendance-form" onSubmit={(event) => void recordManual(event)}>
          <h2>Record attendance manually</h2>
          <p className="module-description">QR scans are validated by the student app; use this form for documented staff corrections or exceptions.</p>
          <div className="student-form-grid">
            <label>
              Active student
              <select required value={studentId} disabled={saving} onChange={(event) => setStudentId(event.target.value)}>
                <option value="">Select a student</option>
                {students.map((student) => <option key={student.id} value={student.id}>{student.full_name} ({student.student_number})</option>)}
              </select>
            </label>
            <label>
              Reason (required)
              <input required maxLength={300} value={reason} disabled={saving} onChange={(event) => setReason(event.target.value)} />
            </label>
          </div>
          <div className="student-form-actions"><button className="primary-button" type="submit" disabled={saving || !studentId || !reason.trim()}>{saving ? "Recording…" : "Record attendance"}</button></div>
        </form>
      )}

      {correction && (
        <div className="module-confirm" role="alertdialog" aria-labelledby="correction-title">
          <h2 id="correction-title">Correct attendance record</h2>
          <p>Removing {correction.student?.name ?? `student ${correction.student_id}`} from this event is audited and cannot be undone.</p>
          <label>Correction reason<input required maxLength={300} value={correctionReason} onChange={(event) => setCorrectionReason(event.target.value)} /></label>
          <button className="danger-button" type="button" disabled={saving || !correctionReason.trim()} onClick={() => void correctRecord()}>Confirm correction</button>
          <button className="quiet-button" type="button" disabled={saving} onClick={() => setCorrection(null)}>Cancel</button>
        </div>
      )}

      {loading ? <p className="module-state" role="status">Loading attendance…</p> : error && records.length === 0 ? null : !eventId ? <p className="module-state">Select an event to view attendance.</p> : records.length === 0 ? <p className="module-state">No attendance records for this event.</p> : (
        <div className="student-table-wrap">
          <table className="student-table">
            <thead><tr><th>Student</th><th>House</th><th>Method</th><th>Checked in</th><th>Reason</th><th>Actions</th></tr></thead>
            <tbody>{records.map((record) => (
              <tr key={record.id}>
                <td>{record.student?.name ?? `Student ${record.student_id}`} · {record.student?.student_number ?? "—"}</td>
                <td><HouseBadge name={record.house?.name ?? `House ${record.house_id}`} colorHex={record.house?.color_hex} /></td>
                <td>{record.method ?? "—"}</td>
                <td>{record.checked_in_at ? new Date(record.checked_in_at).toLocaleString() : "—"}</td>
                <td>{record.manual_reason ?? "—"}</td>
                <td>{canManage && <button className="danger-button" type="button" onClick={() => { setCorrection(record); setCorrectionReason(""); }}>Correct</button>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}
