import { useEffect, useState, type FormEvent } from "react";
import type {
  DesktopAccountStatus,
  DesktopManagedUser,
  DesktopUserCreateInput,
  DesktopUserQuery,
  DesktopUserRole,
} from "../../../shared/api";

interface UsersPageProps {
  canManage: boolean;
  currentUserId: number;
}

type UserAction =
  | { kind: "approve" | "reactivate" | "password-reset"; user: DesktopManagedUser }
  | { kind: "reject" | "suspend"; user: DesktopManagedUser };

type LinkTarget = DesktopManagedUser | null;

const roles: Array<{ value: DesktopUserRole; label: string }> = [
  { value: "admin", label: "Administrator" },
  { value: "house_officer", label: "House officer" },
  { value: "faculty", label: "Faculty" },
  { value: "student", label: "Student" },
];

const statuses: Array<{ value: DesktopAccountStatus; label: string }> = [
  { value: "pending", label: "Pending" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
  { value: "deactivated", label: "Deactivated" },
  { value: "invited", label: "Invited" },
];

function message(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function roleLabel(role: DesktopUserRole): string {
  return roles.find((item) => item.value === role)?.label ?? role;
}

export function UsersPage({ canManage, currentUserId }: UsersPageProps) {
  const [users, setUsers] = useState<DesktopManagedUser[]>([]);
  const [houses, setHouses] = useState<Array<{ id: number; name: string }>>([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [houseError, setHouseError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<DesktopManagedUser | null>(null);
  const [linking, setLinking] = useState<LinkTarget>(null);
  const [studentNumber, setStudentNumber] = useState("");
  const [course, setCourse] = useState("");
  const [yearLevel, setYearLevel] = useState("1");
  const [action, setAction] = useState<UserAction | null>(null);
  const [reason, setReason] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<DesktopUserRole>("student");
  const [officerHouseId, setOfficerHouseId] = useState("");

  useEffect(() => {
    let active = true;
    void window.desktop.listHouses(1).then((result) => {
      if (active) setHouses(result.data.map(({ id, name }) => ({ id, name })));
    }).catch((requestError: unknown) => {
      if (active) setHouseError(message(requestError, "House options could not be loaded."));
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const query: DesktopUserQuery = { page, per_page: 25 };
    if (search) query.search = search;
    if (roleFilter) query.role = roleFilter as DesktopUserRole;
    if (statusFilter) query.account_status = statusFilter as DesktopAccountStatus;
    void window.desktop.listUsers(query).then((result) => {
      if (!active) return;
      setUsers(result.data);
      setMeta(result.meta);
      setLoading(false);
    }).catch((requestError: unknown) => {
      if (!active) return;
      setError(message(requestError, "The user directory could not be loaded."));
      setLoading(false);
    });
    return () => { active = false; };
  }, [page, search, roleFilter, statusFilter, reloadKey]);

  function startCreate() {
    setFullName("");
    setEmail("");
    setRole("student");
    setOfficerHouseId("");
    setShowCreate(true);
    setEditing(null);
  }

  function startLink(user: DesktopManagedUser) {
    setLinking(user);
    setStudentNumber("");
    setCourse("");
    setYearLevel("1");
    setError(null);
  }

  async function saveLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!linking) return;
    setSaving(true);
    setError(null);
    try {
      await window.desktop.linkStudentRecord(linking.id, {
        student_number: studentNumber.trim(),
        course: course.trim(),
        year_level: Number(yearLevel),
      });
      setNotice("Student record linked.");
      setLinking(null);
    } catch (requestError) {
      setError(message(requestError, "The student record could not be linked."));
    } finally {
      setSaving(false);
    }
  }

  function startEdit(user: DesktopManagedUser) {
    setFullName(user.full_name);
    setEmail(user.email);
    setRole(user.role);
    setOfficerHouseId(user.officer_house_id ? String(user.officer_house_id) : "");
    setEditing(user);
    setShowCreate(false);
  }

  function closeForm() {
    setShowCreate(false);
    setEditing(null);
  }

  async function saveUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (role === "house_officer" && !officerHouseId) {
      setError("A house must be assigned to a house officer.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await window.desktop.updateUser(editing.id, {
          role,
          officer_house_id: role === "house_officer" ? Number(officerHouseId) : null,
        });
        setNotice("User role and house assignment updated.");
      } else {
        const input: DesktopUserCreateInput = {
          full_name: fullName.trim(),
          email: email.trim(),
          role,
          officer_house_id: role === "house_officer" ? Number(officerHouseId) : null,
        };
        await window.desktop.createUser(input);
        setNotice("Account created in pending status. Send a password-reset link after approval to let the account holder set a password.");
        setPage(1);
      }
      closeForm();
      setReloadKey((value) => value + 1);
    } catch (requestError) {
      setError(message(requestError, "The account could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  async function confirmAction() {
    if (!action) return;
    if ((action.kind === "reject" || action.kind === "suspend") && reason.trim().length < 3) {
      setError("Enter a reason of at least 3 characters.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (action.kind === "approve") {
        await window.desktop.approveUser(action.user.id);
        setNotice("Account approved.");
      } else if (action.kind === "reject") {
        await window.desktop.rejectUser(action.user.id, reason.trim());
        setNotice("Account rejected and deactivated.");
      } else if (action.kind === "suspend") {
        await window.desktop.suspendUser(action.user.id, reason.trim());
        setNotice("Account suspended and active sessions revoked.");
      } else if (action.kind === "reactivate") {
        await window.desktop.reactivateUser(action.user.id);
        setNotice("Account reactivated.");
      } else {
        setNotice(await window.desktop.sendUserPasswordReset(action.user.id));
      }
      setAction(null);
      setReason("");
      setReloadKey((value) => value + 1);
    } catch (requestError) {
      setError(message(requestError, "The requested account action could not be completed."));
    } finally {
      setSaving(false);
    }
  }

  function submitFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  const activeForm = showCreate || editing !== null;

  return (
    <section className="module-page" aria-labelledby="users-title">
      <header className="module-heading">
        <div>
          <h1 id="users-title">User management</h1>
          <p className="module-description">Review registrations and manage account access without deleting account history.</p>
        </div>
        {canManage && <button className="primary-button" type="button" onClick={startCreate}>Create account</button>}
      </header>
      {linking && (
        <form className="student-form" onSubmit={(event) => void saveLink(event)}>
          <div className="student-form-heading"><h2>Link student record for {linking.full_name}</h2><button className="quiet-button" type="button" onClick={() => setLinking(null)}>Cancel</button></div>
          <p className="module-description">A student needs a record and a house before they can check in. The first and last name come from the account name.</p>
          <div className="student-form-grid">
            <label>Student number<input required maxLength={20} value={studentNumber} onChange={(event) => setStudentNumber(event.target.value)} /></label>
            <label>Course<input required maxLength={100} value={course} onChange={(event) => setCourse(event.target.value)} /></label>
            <label>Year level<select value={yearLevel} onChange={(event) => setYearLevel(event.target.value)}>{[1, 2, 3, 4, 5, 6].map((level) => <option key={level} value={level}>{level}</option>)}</select></label>
          </div>
          <div className="student-form-actions"><button className="primary-button" type="submit" disabled={saving}>{saving ? "Linking…" : "Link record"}</button></div>
        </form>
      )}
      {notice && <div className="module-notice" role="status"><span>{notice}</span><button type="button" aria-label="Dismiss notice" onClick={() => setNotice(null)}>×</button></div>}
      {error && <p className="module-error" role="alert">{error}</p>}
      {houseError && <p className="module-error" role="alert">{houseError}</p>}

      {activeForm && (
        <form className="student-form" onSubmit={(event) => void saveUser(event)}>
          <div className="student-form-heading"><h2>{editing ? "Edit account role" : "Create account"}</h2><button className="quiet-button" type="button" onClick={closeForm}>Cancel</button></div>
          <div className="student-form-grid">
            {!editing && <>
              <label>Full name<input required minLength={2} maxLength={150} value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>
              <label>Email<input required type="email" maxLength={255} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
            </>}
            {editing && <p className="user-edit-identity">{editing.full_name} · {editing.email}</p>}
            <label>Role<select value={role} onChange={(event) => setRole(event.target.value as DesktopUserRole)}>{roles.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
            {role === "house_officer" && <label>Assigned house<select required value={officerHouseId} onChange={(event) => setOfficerHouseId(event.target.value)}><option value="">Select a house</option>{houses.map((house) => <option key={house.id} value={house.id}>{house.name}</option>)}</select></label>}
          </div>
          {!editing && <p className="module-description">New accounts are created pending approval with no password. Passwords are set through the server's password-reset flow.</p>}
          <div className="student-form-actions"><button className="primary-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save account"}</button></div>
        </form>
      )}

      <form className="user-filters" onSubmit={submitFilters}>
        <label>Search users<input type="search" maxLength={150} value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Name or email" /></label>
        <label>Role<select value={roleFilter} onChange={(event) => { setRoleFilter(event.target.value); setPage(1); }}><option value="">All roles</option>{roles.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        <label>Account status<select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}><option value="">All statuses</option>{statuses.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        <button className="quiet-button" type="submit" disabled={loading}>Apply filters</button>
      </form>

      {loading && users.length === 0 ? <p className="module-state" role="status">Loading users…</p> : error && users.length === 0 ? null : users.length === 0 ? <p className="module-state">No user accounts match these filters.</p> : (
        <>
          <div className="student-table-wrap">
            <table className="student-table user-table">
              <thead><tr><th>Account</th><th>Role</th><th>House</th><th>Status</th><th>Last login</th><th>Actions</th></tr></thead>
              <tbody>{users.map((user) => {
                const self = user.id === currentUserId;
                const status = user.account_status ?? (user.is_active ? "active" : "deactivated");
                const houseName = houses.find((house) => house.id === user.officer_house_id)?.name ?? (user.officer_house_id ? `House ${user.officer_house_id}` : "—");
                return <tr key={user.id}>
                  <td><strong>{user.full_name}</strong><small>{user.email}</small></td>
                  <td>{roleLabel(user.role)}</td>
                  <td>{houseName}</td>
                  <td><span className={`user-status user-status-${status}`}>{statuses.find((item) => item.value === status)?.label ?? status}</span>{user.status_reason && <small className="user-status-reason">{user.status_reason}</small>}</td>
                  <td>{user.last_login_at ? new Date(user.last_login_at).toLocaleString() : "Never"}</td>
                  <td className="user-actions">
                    {canManage && <>
                      {!self && <button className="quiet-button" type="button" onClick={() => startEdit(user)}>Edit role</button>}
                      {status === "pending" && <><button className="primary-button" type="button" disabled={saving} onClick={() => setAction({ kind: "approve", user })}>Approve</button><button className="danger-button" type="button" disabled={saving} onClick={() => { setReason(""); setAction({ kind: "reject", user }); }}>Reject</button></>}
                      {status === "active" && !self && <button className="danger-button" type="button" disabled={saving} onClick={() => { setReason(""); setAction({ kind: "suspend", user }); }}>Suspend</button>}
                      {(status === "suspended" || status === "deactivated") && !self && <button className="primary-button" type="button" disabled={saving} onClick={() => setAction({ kind: "reactivate", user })}>Reactivate</button>}
                      {user.role === "student" && status !== "deactivated" && <button className="quiet-button" type="button" disabled={saving} onClick={() => startLink(user)}>Link student record</button>}
                      {status !== "deactivated" && <button className="quiet-button" type="button" disabled={saving} onClick={() => setAction({ kind: "password-reset", user })}>Send reset link</button>}
                    </>}
                  </td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          <div className="student-pagination"><span>{meta.total} accounts · Page {meta.current_page} of {meta.last_page}</span><div><button className="quiet-button" type="button" disabled={loading || page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button className="quiet-button" type="button" disabled={loading || page >= meta.last_page} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>
        </>
      )}

      {action && (
        <div className="module-confirm" role="alertdialog" aria-labelledby="user-action-title" aria-describedby="user-action-description">
          <h2 id="user-action-title">{action.kind === "approve" ? "Approve account?" : action.kind === "reject" ? "Reject account?" : action.kind === "suspend" ? "Suspend account?" : action.kind === "reactivate" ? "Reactivate account?" : "Send password-reset link?"}</h2>
          <p id="user-action-description">{action.user.full_name} · {action.user.email}{action.kind === "suspend" ? " Active sessions will be revoked." : action.kind === "reject" ? " The account is deactivated; its history is retained." : action.kind === "password-reset" ? " The reset token will not be shown in this application." : ""}</p>
          {(action.kind === "reject" || action.kind === "suspend") && <label>Reason<input required minLength={3} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} /></label>}
          <button className={action.kind === "reject" || action.kind === "suspend" ? "danger-button" : "primary-button"} type="button" disabled={saving || ((action.kind === "reject" || action.kind === "suspend") && reason.trim().length < 3)} onClick={() => void confirmAction()}>{saving ? "Working…" : "Confirm"}</button>
          <button className="quiet-button" type="button" disabled={saving} onClick={() => setAction(null)}>Cancel</button>
        </div>
      )}
    </section>
  );
}
