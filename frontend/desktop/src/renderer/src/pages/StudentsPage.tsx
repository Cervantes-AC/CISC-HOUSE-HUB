import { useEffect, useState, type FormEvent } from "react";
import type {
  DesktopStudent,
  DesktopStudentInput,
  DesktopStudentListQuery,
} from "../../../shared/api";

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

export function StudentsPage() {
  const [students, setStudents] = useState<DesktopStudent[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [activeOnly, setActiveOnly] = useState(false);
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
    if (activeOnly) query.is_active = true;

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
  }, [page, search, activeOnly, reloadKey]);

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
    const yearLevel = Number(form.year_level);
    if (!Number.isInteger(yearLevel) || yearLevel < 1 || yearLevel > 6) {
      setFormError("Year level must be a whole number from 1 to 6.");
      return;
    }

    const input: DesktopStudentInput = {
      student_number: form.student_number.trim(),
      first_name: form.first_name.trim(),
      middle_name: form.middle_name.trim() || null,
      last_name: form.last_name.trim(),
      course: form.course.trim(),
      year_level: yearLevel,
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
            Search, add and update student records. Deactivation preserves the student's history.
          </p>
        </div>
        <button className="primary-button" type="button" onClick={startCreate}>
          Add student
        </button>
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
              <input required maxLength={20} value={form.student_number} onChange={(event) => updateField("student_number", event.target.value)} />
            </label>
            <label>
              First name
              <input required maxLength={80} value={form.first_name} onChange={(event) => updateField("first_name", event.target.value)} />
            </label>
            <label>
              Middle name
              <input maxLength={80} value={form.middle_name} onChange={(event) => updateField("middle_name", event.target.value)} />
            </label>
            <label>
              Last name
              <input required maxLength={80} value={form.last_name} onChange={(event) => updateField("last_name", event.target.value)} />
            </label>
            <label>
              Course
              <input required maxLength={100} value={form.course} onChange={(event) => updateField("course", event.target.value)} />
            </label>
            <label>
              Year level
              <input required type="number" min={1} max={6} step={1} value={form.year_level} onChange={(event) => updateField("year_level", event.target.value)} />
            </label>
          </div>
          {formMode !== "create" && (
            <label className="student-active-toggle">
              <input type="checkbox" checked={form.is_active} onChange={(event) => updateField("is_active", event.target.checked)} />
              Student is active
            </label>
          )}
          {formError && <p className="module-error" role="alert">{formError}</p>}
          <div className="student-form-actions">
            <button className="primary-button" type="submit" disabled={saving}>
              {saving ? "Saving…" : formMode === "create" ? "Create student" : "Save changes"}
            </button>
          </div>
        </form>
      )}

      <div className="student-toolbar">
        <label className="student-search">
          <span className="sr-only">Search students</span>
          <input
            type="search"
            placeholder="Search name or student number"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </label>
        <label className="student-active-toggle">
          <input
            type="checkbox"
            checked={activeOnly}
            onChange={(event) => {
              setActiveOnly(event.target.checked);
              setPage(1);
            }}
          />
          Active students only
        </label>
        <button className="quiet-button" type="button" onClick={() => setReloadKey((key) => key + 1)}>
          Refresh
        </button>
      </div>

      {listError && <p className="module-error" role="alert">{listError}</p>}
      {loading ? (
        <p className="module-state" role="status">Loading students…</p>
      ) : listError ? null : students.length === 0 ? (
        <p className="module-state">No student records match this search.</p>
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
                    <td>{student.last_name}, {student.first_name}{student.middle_name ? ` ${student.middle_name}` : ""}</td>
                    <td>{student.course} · Year {student.year_level}</td>
                    <td>{student.house?.house_name ?? "Unassigned"}</td>
                    <td>{student.is_active ? "Active" : "Inactive"}</td>
                    <td className="student-row-actions">
                      <button className="quiet-button" type="button" onClick={() => startEdit(student)}>Edit</button>
                      {student.is_active && (confirmDeactivateId === student.id ? (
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
