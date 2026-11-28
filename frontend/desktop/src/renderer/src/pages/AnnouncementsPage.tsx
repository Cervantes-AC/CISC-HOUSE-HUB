import { useEffect, useState, type FormEvent } from "react";
import type {
  DesktopAnnouncement,
  DesktopAnnouncementInput,
  DesktopAnnouncementStatus,
  DesktopHouse,
} from "../../../shared/api";

interface AnnouncementsPageProps {
  canManage: boolean;
}

type PendingTransition = { kind: "publish" | "archive"; announcement: DesktopAnnouncement } | null;

function message(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function localDateTime(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function AnnouncementsPage({ canManage }: AnnouncementsPageProps) {
  const [announcements, setAnnouncements] = useState<DesktopAnnouncement[]>([]);
  const [houses, setHouses] = useState<DesktopHouse[]>([]);
  const [status, setStatus] = useState<DesktopAnnouncementStatus>("all");
  const [houseFilter, setHouseFilter] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [houseError, setHouseError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<DesktopAnnouncement | "create" | null>(null);
  const [transition, setTransition] = useState<PendingTransition>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [houseId, setHouseId] = useState("");
  const [pinned, setPinned] = useState(false);
  const [expiresAt, setExpiresAt] = useState("");

  useEffect(() => {
    let active = true;
    void window.desktop.listHouses(1).then((result) => {
      if (active) setHouses(result.data);
    }).catch((requestError: unknown) => {
      if (active) setHouseError(message(requestError, "House options could not be loaded."));
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const query: { page: number; per_page: number; status: DesktopAnnouncementStatus; house_id?: number } = {
      page,
      per_page: 25,
      status,
    };
    if (houseFilter) query.house_id = Number(houseFilter);
    void window.desktop.listAnnouncements(query).then((result) => {
      if (!active) return;
      setAnnouncements(result.data);
      setLastPage(result.meta.last_page);
      setTotal(result.meta.total);
      setLoading(false);
    }).catch((requestError: unknown) => {
      if (!active) return;
      setError(message(requestError, "Announcements could not be loaded."));
      setLoading(false);
    });
    return () => { active = false; };
  }, [page, status, houseFilter, reloadKey]);

  function startCreate() {
    setEditing("create");
    setTitle("");
    setBody("");
    setHouseId("");
    setPinned(false);
    setExpiresAt("");
  }

  function startEdit(announcement: DesktopAnnouncement) {
    setEditing(announcement);
    setTitle(announcement.title);
    setBody(announcement.body);
    setHouseId(announcement.house_id === null ? "" : String(announcement.house_id));
    setPinned(announcement.is_pinned);
    setExpiresAt(localDateTime(announcement.expires_at));
  }

  async function saveAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const input: DesktopAnnouncementInput = {
      title: title.trim(),
      body: body.trim(),
      house_id: houseId ? Number(houseId) : null,
      is_pinned: pinned,
      expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
    };
    try {
      if (editing === "create") {
        await window.desktop.createAnnouncement(input);
        setNotice("Announcement saved as a draft.");
        setPage(1);
      } else if (editing) {
        await window.desktop.updateAnnouncement(editing.id, input);
        setNotice("Announcement updated.");
      }
      setEditing(null);
      setReloadKey((value) => value + 1);
    } catch (requestError) {
      setError(message(requestError, "The announcement could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  async function confirmTransition() {
    if (!transition) return;
    setSaving(true);
    setError(null);
    try {
      if (transition.kind === "publish") {
        await window.desktop.publishAnnouncement(transition.announcement.id);
        setNotice("Announcement published and notifications delivered.");
      } else {
        await window.desktop.archiveAnnouncement(transition.announcement.id);
        setNotice("Announcement archived; its history was retained.");
      }
      setTransition(null);
      setReloadKey((value) => value + 1);
    } catch (requestError) {
      setError(message(requestError, "The announcement status could not be changed."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="module-page" aria-labelledby="announcements-title">
      <header className="module-heading">
        <div>
          <p className="eyebrow">ADMINISTRATION</p>
          <h1 id="announcements-title">Announcements</h1>
          <p className="module-description">Draft, publish, and archive audience notices. Published items are delivered by the server.</p>
        </div>
        {canManage && <button className="primary-button" type="button" onClick={startCreate}>Create announcement</button>}
      </header>
      {notice && <div className="module-notice" role="status"><span>{notice}</span><button type="button" aria-label="Dismiss notice" onClick={() => setNotice(null)}>×</button></div>}
      {error && <p className="module-error" role="alert">{error}</p>}
      {houseError && <p className="module-error" role="alert">{houseError}</p>}

      {editing && (
        <form className="student-form announcement-editor" onSubmit={(event) => void saveAnnouncement(event)}>
          <div className="student-form-heading"><h2>{editing === "create" ? "New draft" : "Edit announcement"}</h2><button className="quiet-button" type="button" onClick={() => setEditing(null)}>Cancel</button></div>
          <div className="student-form-grid">
            <label>Title<input required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
            <label>Audience house<select value={houseId} onChange={(event) => setHouseId(event.target.value)}><option value="">All houses</option>{houses.map((house) => <option key={house.id} value={house.id}>{house.name}</option>)}</select></label>
            <label className="announcement-body-field">Message<textarea required maxLength={65535} rows={7} value={body} onChange={(event) => setBody(event.target.value)} /></label>
            <label>Expiry (optional)<input type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} /></label>
          </div>
          <label className="student-active-toggle"><input type="checkbox" checked={pinned} onChange={(event) => setPinned(event.target.checked)} />Pin announcement to the top of the feed</label>
          <div className="student-form-actions"><button className="primary-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save draft"}</button></div>
        </form>
      )}

      <div className="announcement-filters">
        <label>Status<select value={status} onChange={(event) => { setStatus(event.target.value as DesktopAnnouncementStatus); setPage(1); }}><option value="all">All, including archived</option><option value="draft">Drafts</option><option value="active">Published and active</option><option value="archived">Archived</option></select></label>
        <label>House<select value={houseFilter} onChange={(event) => { setHouseFilter(event.target.value); setPage(1); }}><option value="">All houses</option>{houses.map((house) => <option key={house.id} value={house.id}>{house.name}</option>)}</select></label>
      </div>

      {loading && announcements.length === 0 ? <p className="module-state" role="status">Loading announcements…</p> : error && announcements.length === 0 ? null : announcements.length === 0 ? <p className="module-state">No announcements match these filters.</p> : (
        <>
          <div className="announcement-list">
            {announcements.map((announcement) => (
              <article className="announcement-card" key={announcement.id}>
                <div className="announcement-card-heading">
                  <div><h2>{announcement.title}{announcement.is_pinned && <span className="announcement-pinned">Pinned</span>}</h2><p>{announcement.house?.name ?? "All houses"} · {announcement.author?.full_name ?? "Unknown author"}</p></div>
                  <span className={`user-status ${announcement.is_draft ? "user-status-pending" : announcement.is_archived ? "user-status-deactivated" : "user-status-active"}`}>{announcement.is_draft ? "Draft" : announcement.is_archived ? "Archived" : "Published"}</span>
                </div>
                <p className="announcement-preview">{announcement.body}</p>
                <div className="announcement-card-footer">
                  <span>{announcement.published_at ? `Published ${new Date(announcement.published_at).toLocaleString()}` : `Created ${announcement.created_at ? new Date(announcement.created_at).toLocaleString() : "—"}`}{announcement.expires_at && ` · Expires ${new Date(announcement.expires_at).toLocaleString()}`}</span>
                  {canManage && <div className="announcement-actions">
                    <button className="quiet-button" type="button" onClick={() => startEdit(announcement)}>Edit</button>
                    {announcement.is_draft && <button className="primary-button" type="button" onClick={() => setTransition({ kind: "publish", announcement })}>Publish</button>}
                    {!announcement.is_draft && !announcement.is_archived && <button className="danger-button" type="button" onClick={() => setTransition({ kind: "archive", announcement })}>Archive</button>}
                  </div>}
                </div>
              </article>
            ))}
          </div>
          <div className="student-pagination"><span>{total} announcements · Page {page} of {lastPage}</span><div><button className="quiet-button" type="button" disabled={loading || page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button className="quiet-button" type="button" disabled={loading || page >= lastPage} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>
        </>
      )}

      {transition && <div className="module-confirm" role="alertdialog" aria-labelledby="announcement-transition-title">
        <h2 id="announcement-transition-title">{transition.kind === "publish" ? "Publish announcement?" : "Archive announcement?"}</h2>
        <p>{transition.announcement.title}{transition.kind === "publish" ? " will be sent to its audience, and the server will create notifications." : " will leave the active feed. The announcement and audit history are retained."}</p>
        <button className={transition.kind === "publish" ? "primary-button" : "danger-button"} type="button" disabled={saving} onClick={() => void confirmTransition()}>{saving ? "Working…" : "Confirm"}</button>
        <button className="quiet-button" type="button" disabled={saving} onClick={() => setTransition(null)}>Cancel</button>
      </div>}
    </section>
  );
}
