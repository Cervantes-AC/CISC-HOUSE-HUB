import { HouseBadge } from "../components/HouseBadge";
import { useEffect, useState, type FormEvent } from "react";
import type {
  DesktopStudent,
  DesktopStudentInput,
  DesktopStudentListQuery,
} from "../../../shared/api";

interface StudentsPageProps {
  canCreate: boolean;
  canUpdate: boolean;
  canDeactivate: boolean;
}

interface StudentFormState {
  student_number: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  course: string;
  year_level: string;
  is_active: boolean;
}

const emptyForm: StudentFormState = {
  student_number: "",
  first_name: "",
  middle_name: "",
  last_name: "",
  course: "",
  year_level: "",
  is_active: true,
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function StudentsPage({
  canCreate,
  canUpdate,
  canDeactivate,
}: StudentsPageProps) {
  const [students, setStudents] = useState<DesktopStudent[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [course, setCourse] = useState("");
  const [yearLevel, setYearLevel] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [formMode, setFormMode] = useState<"create" | DesktopStudent | null>(null);
  const [form, setForm] = useState<StudentFormState>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deactivatingId, setDeactivatingId] = useState<number | null>(null);
  const [confirmDeactivateId, setConfirmDeactivateId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    const query: DesktopStudentListQuery = { page, per_page: 25 };
    if (search.trim()) query.search = search.trim();
    if (course.trim()) query.course = course.trim();
    if (yearLevel) query.year_level = Number(yearLevel);
    if (status !== "all") query.is_active = status === "active";

    setLoading(true);
    setListError(null);
    void window.desktop.listStudents(query).then((result) => {
      if (!current) return;
      setStudents(result.data);
      setLastPage(result.meta.last_page);
      setTotal(result.meta.total);
      setLoading(false);
    }).catch((error: unknown) => {
      if (!current) return;
      setListError(getErrorMessage(error, "The student list could not be loaded."));
      setLoading(false);
    });

    return () => {
      current = false;
    };
  }, [page, search, course, yearLevel, status, reloadKey]);

  function resetPageAnd(update: () => void) {
    setPage(1);
    update();
  }

  function startCreate() {
    setFormMode("create");
    setForm(emptyForm);
    setFormError(null);
  }

  function startEdit(student: DesktopStudent) {
    setFormMode(student);
    setForm({
      student_number: student.student_number,
      first_name: student.first_name,
      middle_name: student.middle_name ?? "",
      last_name: student.last_name,
      course: student.course,
      year_level: String(student.year_level),
      is_active: student.is_active,
    });
    setFormError(null);
  }

  function closeForm() {
    if (saving) return;
    setFormMode(null);
    setFormError(null);
  }

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const year = Number(form.year_level);
    if (!Number.isInteger(year) || year < 1 || year > 6) {
      setFormError("Year level must be a whole number from 1 to 6.");
      return;
    }

    const input: DesktopStudentInput = {
      student_number: form.student_number.trim(),
      first_name: form.first_name.trim(),
      middle_name: form.middle_name.trim() || null,
      last_name: form.last_name.trim(),
      course: form.course.trim(),
      year_level: year,
      ...(formMode !== "create" ? { is_active: form.is_active } : {}),
    };

    setSaving(true);
    setFormError(null);
    try {
      if (formMode === "create") {
        await window.desktop.createStudent(input);
        setNotice("Student record created.");
        setPage(1);
      } else if (formMode) {
        await window.desktop.updateStudent(formMode.id, input);
        setNotice("Student record updated.");
      }
      setFormMode(null);
      setReloadKey((key) => key + 1);
    } catch (error) {
      setFormError(getErrorMessage(error, "The student record could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  async function deactivateStudent(student: DesktopStudent) {
    setDeactivatingId(student.id);
    setConfirmDeactivateId(null);
    setListError(null);
    try {
      await window.desktop.deactivateStudent(student.id);
      setNotice("Student deactivated. The record and its history were kept.");
      setReloadKey((key) => key + 1);
    } catch (error) {
      setListError(getErrorMessage(error, "The student could not be deactivated."));
    } finally {
      setDeactivatingId(null);
    }
  }

  function updateField<K extends keyof StudentFormState>(
    key: K,
    value: StudentFormState[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  return (
    <section className="module-page" aria-labelledby="students-title">
      <header className="module-heading">
        <div>
          <p className="eyebrow">RECORDS</p>
          <h1 id="students-title">Student management</h1>
          <p className="module-description">
            Search, add and update student records. Deactivation preserves their history.
          </p>
        </div>
        {canCreate && (
          <button className="primary-button" type="button" onClick={startCreate}>
            Add student
          </button>
        )}
      </header>

      {notice && (
        <div className="module-notice" role="status">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notice">×</button>
        </div>
      )}

      {formMode && (
        <form className="student-form" onSubmit={(event) => void submitForm(event)}>
          <div className="student-form-heading">
            <h2>{formMode === "create" ? "Add student" : "Edit student record"}</h2>
            <button type="button" className="quiet-button" onClick={closeForm} disabled={saving}>
              Cancel
            </button>
          </div>
          <div className="student-form-grid">
            <label>
              Student number
              <input required maxLength={20} disabled={saving} value={form.student_number} onChange={(event) => updateField("student_number", event.target.value)} />
            </label>
            <label>
              First name
              <input required maxLength={80} disabled={saving} value={form.first_name} onChange={(event) => updateField("first_name", event.target.value)} />
            </label>
            <label>
              Middle name
              <input maxLength={80} disabled={saving} value={form.middle_name} onChange={(event) => updateField("middle_name", event.target.value)} />
            </label>
            <label>
              Last name
              <input required maxLength={80} disabled={saving} value={form.last_name} onChange={(event) => updateField("last_name", event.target.value)} />
            </label>
            <label>
              Course
              <input required maxLength={100} disabled={saving} value={form.course} onChange={(event) => updateField("course", event.target.value)} />
            </label>
            <label>
              Year level
              <input required type="number" min={1} max={6} step={1} disabled={saving} value={form.year_level} onChange={(event) => updateField("year_level", event.target.value)} />
            </label>
          </div>
          {formMode !== "create" && canUpdate && (
            <label className="student-active-toggle">
              <input type="checkbox" checked={form.is_active} disabled={saving} onChange={(event) => updateField("is_active", event.target.checked)} />
              Student is active
            </label>
          )}
          {formError && <p className="module-error" role="alert">{formError}</p>}
          <div className="student-form-actions">
            <button className="primary-button" type="submit" disabled={saving || (formMode !== "create" && !canUpdate)}>
              {saving ? "Saving…" : formMode === "create" ? "Create student" : "Save changes"}
            </button>
          </div>
        </form>
      )}

      <div className="student-toolbar">
        <label className="student-search">
          <span className="sr-only">Search students</span>
          <input type="search" placeholder="Search name or student number" value={search} onChange={(event) => resetPageAnd(() => setSearch(event.target.value))} />
        </label>
        <label>
          <span className="sr-only">Filter by course</span>
          <input type="search" placeholder="Course" value={course} onChange={(event) => resetPageAnd(() => setCourse(event.target.value))} />
        </label>
        <label>
          <span className="sr-only">Filter by year level</span>
          <select value={yearLevel} onChange={(event) => resetPageAnd(() => setYearLevel(event.target.value))}>
            <option value="">All years</option>
            {[1, 2, 3, 4, 5, 6].map((year) => <option key={year} value={year}>{`Year ${year}`}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Filter by status</span>
          <select value={status} onChange={(event) => resetPageAnd(() => setStatus(event.target.value as typeof status))}>
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
        <button className="quiet-button" type="button" onClick={() => setReloadKey((key) => key + 1)}>
          Refresh
        </button>
      </div>

      {listError && <p className="module-error" role="alert">{listError}</p>}
      {loading ? (
        <p className="module-state" role="status">Loading students…</p>
      ) : listError ? null : students.length === 0 ? (
        <p className="module-state">No student records match these filters.</p>
      ) : (
        <>
          <div className="student-table-wrap">
            <table className="student-table">
              <caption className="sr-only">Student records</caption>
              <thead>
                <tr>
                  <th scope="col">Student number</th>
                  <th scope="col">Name</th>
                  <th scope="col">Course / year</th>
                  <th scope="col">House</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student.id}>
                    <td>{student.student_number}</td>
                    <td>{student.full_name}</td>
                    <td>{student.course} · Year {student.year_level}</td>
                    <td>{student.house?.house_name ? <HouseBadge name={student.house.house_name} /> : "Unassigned"}</td>
                    <td>{student.is_active ? "Active" : "Inactive"}</td>
                    <td className="student-row-actions">
                      {canUpdate && <button className="quiet-button" type="button" onClick={() => startEdit(student)}>Edit</button>}
                      {canDeactivate && student.is_active && (confirmDeactivateId === student.id ? (
                        <>
                          <button className="danger-button" type="button" disabled={deactivatingId !== null} onClick={() => void deactivateStudent(student)}>Confirm</button>
                          <button className="quiet-button" type="button" onClick={() => setConfirmDeactivateId(null)}>Cancel</button>
                        </>
                      ) : (
                        <button className="danger-button" type="button" disabled={deactivatingId !== null} onClick={() => setConfirmDeactivateId(student.id)}>Deactivate</button>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="student-pagination">
            <span>{total} {total === 1 ? "student" : "students"} · Page {page} of {lastPage}</span>
            <div>
              <button className="quiet-button" type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
              <button className="quiet-button" type="button" disabled={page >= lastPage} onClick={() => setPage((current) => current + 1)}>Next</button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
