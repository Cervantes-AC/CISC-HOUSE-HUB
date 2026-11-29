import { HouseBadge } from "../components/HouseBadge";
import { useEffect, useState, type FormEvent } from "react";
import type {
  DesktopHouse,
  DesktopHouseAssignment,
  DesktopStudent,
} from "../../../shared/api";

interface AssignmentsPageProps {
  canCreate: boolean;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function AssignmentsPage({ canCreate }: AssignmentsPageProps) {
  const [students, setStudents] = useState<DesktopStudent[]>([]);
  const [houses, setHouses] = useState<DesktopHouse[]>([]);
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedHouseId, setSelectedHouseId] = useState("");
  const [reason, setReason] = useState("");
  const [history, setHistory] = useState<DesktopHouseAssignment[]>([]);
  const [loadingDirectory, setLoadingDirectory] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmTransfer, setConfirmTransfer] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadHistory, setReloadHistory] = useState(0);

  useEffect(() => {
    let current = true;
    setLoadingDirectory(true);
    setError(null);
    void Promise.all([
      window.desktop.listStudents({
        page: 1,
        per_page: 100,
        is_active: true,
        ...(studentSearch.trim() ? { search: studentSearch.trim() } : {}),
      }),
      window.desktop.listHouses(1),
    ]).then(([studentResult, houseResult]) => {
      if (!current) return;
      setStudents(studentResult.data);
      setHouses(houseResult.data);
      setLoadingDirectory(false);
    }).catch((requestError: unknown) => {
      if (!current) return;
      setError(getErrorMessage(requestError, "Student and house options could not be loaded."));
      setLoadingDirectory(false);
    });

    return () => {
      current = false;
    };
  }, [studentSearch]);

  useEffect(() => {
    if (!selectedStudentId) {
      setHistory([]);
      setSelectedHouseId("");
      return;
    }

    let current = true;
    setLoadingHistory(true);
    setError(null);
    void window.desktop.listStudentAssignments(Number(selectedStudentId)).then((result) => {
      if (!current) return;
      setHistory(result.data);
      setLoadingHistory(false);
    }).catch((requestError: unknown) => {
      if (!current) return;
      setError(getErrorMessage(requestError, "Assignment history could not be loaded."));
      setLoadingHistory(false);
    });

    return () => {
      current = false;
    };
  }, [selectedStudentId, reloadHistory]);

  const selectedStudent = students.find((student) => student.id === Number(selectedStudentId));
  const currentAssignment = history.find((assignment) => assignment.is_current);
  const selectedHouse = houses.find((house) => house.id === Number(selectedHouseId));

  async function submitAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedStudentId || !selectedHouseId) {
      setError("Choose both a student and a house.");
      return;
    }
    if (currentAssignment && !confirmTransfer) {
      setConfirmTransfer(true);
      return;
    }

    setSaving(true);
    setError(null);
    setConfirmTransfer(false);
    try {
      await window.desktop.assignHouse({
        student_id: Number(selectedStudentId),
        house_id: Number(selectedHouseId),
        reason: reason.trim() || null,
      });
      setNotice(currentAssignment ? "House transfer completed." : "House assignment created.");
      setReason("");
      setReloadHistory((value) => value + 1);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "The house assignment could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="module-page" aria-labelledby="assignments-title">
      <header className="module-heading">
        <div>
          <p className="eyebrow">MEMBERSHIP</p>
          <h1 id="assignments-title">House assignments</h1>
          <p className="module-description">
            Assign active students or transfer them between houses. Assignment history is immutable.
          </p>
        </div>
      </header>

      {notice && (
        <div className="module-notice" role="status">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notice">×</button>
        </div>
      )}
      {error && <p className="module-error" role="alert">{error}</p>}

      <div className="assignment-layout">
        <section className="student-form" aria-labelledby="assignment-form-title">
          <h2 id="assignment-form-title">Create assignment or transfer</h2>
          <label className="assignment-search">
            Find student
            <input type="search" value={studentSearch} onChange={(event) => {
              setStudentSearch(event.target.value);
              setSelectedStudentId("");
              setConfirmTransfer(false);
            }} placeholder="Name or student number" />
          </label>
          <form onSubmit={(event) => void submitAssignment(event)}>
            <label>
              Active student
              <select required disabled={loadingDirectory || saving} value={selectedStudentId} onChange={(event) => {
                setSelectedStudentId(event.target.value);
                setConfirmTransfer(false);
              }}>
                <option value="">Select a student</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.full_name} ({student.student_number})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Destination house
              <select required disabled={loadingDirectory || saving} value={selectedHouseId} onChange={(event) => setSelectedHouseId(event.target.value)}>
                <option value="">Select a house</option>
                {houses.map((house) => (
                  <option key={house.id} value={house.id}>{house.name}</option>
                ))}
              </select>
            </label>
            <label>
              Reason (optional)
              <textarea maxLength={300} rows={3} disabled={saving} value={reason} onChange={(event) => setReason(event.target.value)} />
            </label>
            {currentAssignment && selectedHouseId === String(currentAssignment.house_id) && (
              <p className="module-error" role="status">
                This student is already assigned to {currentAssignment.house_name}.
              </p>
            )}
            {confirmTransfer && currentAssignment && canCreate && (
              <div className="module-confirm" role="alertdialog" aria-labelledby="transfer-confirm-title">
                <h2 id="transfer-confirm-title">Confirm house transfer</h2>
                <p>
                  Transfer {selectedStudent?.full_name} from {currentAssignment.house_name} to {selectedHouse?.name}? The previous assignment will be closed and retained in history.
                </p>
                <div>
                  <button className="primary-button" type="submit" disabled={saving}>
                    {saving ? "Transferring…" : "Confirm transfer"}
                  </button>
                  <button className="quiet-button" type="button" disabled={saving} onClick={() => setConfirmTransfer(false)}>Cancel</button>
                </div>
              </div>
            )}
            {!confirmTransfer && canCreate && (
              <button
                className="primary-button"
                type="submit"
                disabled={loadingDirectory || saving || !selectedStudentId || !selectedHouseId || (currentAssignment && selectedHouseId === String(currentAssignment.house_id))}
              >
                {currentAssignment ? "Transfer student" : "Assign to house"}
              </button>
            )}
          </form>
        </section>

        <section className="student-form assignment-history" aria-labelledby="assignment-history-title">
          <h2 id="assignment-history-title">Assignment history</h2>
          {!selectedStudent ? (
            <p className="module-state">Select a student to view their assignment history.</p>
          ) : loadingHistory ? (
            <p className="module-state" role="status">Loading assignment history…</p>
          ) : history.length === 0 ? (
            <p className="module-state">No assignment history for {selectedStudent.full_name}.</p>
          ) : (
            <ol className="assignment-timeline">
              {history.map((assignment) => (
                <li key={assignment.id} className={assignment.is_current ? "is-current" : ""}>
                  <div className="assignment-entry-heading">
                    <strong><HouseBadge name={assignment.house_name ?? `House ${assignment.house_id}`} /></strong>
                    <span>{assignment.is_current ? "Current" : "Previous"}</span>
                  </div>
                  <p>{assignment.assigned_at ? new Date(assignment.assigned_at).toLocaleDateString() : "Date unavailable"}</p>
                  {assignment.ended_at && <p>Ended {new Date(assignment.ended_at).toLocaleDateString()}</p>}
                  {assignment.reason && <p>Reason: {assignment.reason}</p>}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </section>
  );
}
