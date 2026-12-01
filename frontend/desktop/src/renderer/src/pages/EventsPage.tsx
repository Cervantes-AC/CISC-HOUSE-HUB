import { QRCodeSVG } from "qrcode.react";
import { HouseBadge } from "../components/HouseBadge";
import { useEffect, useState, type FormEvent } from "react";
import type {
  DesktopEvent,
  DesktopEventInput,
  DesktopEventQrToken,
  DesktopEventStatus,
  DesktopHouse,
} from "../../../shared/api";

interface EventsPageProps {
  canManage: boolean;
}

interface EventFormState {
  title: string;
  description: string;
  venue_name: string;
  starts_at: string;
  ends_at: string;
  venue_latitude: string;
  venue_longitude: string;
  geofence_radius_m: string;
  house_ids: number[];
}

const emptyForm: EventFormState = {
  title: "",
  description: "",
  venue_name: "",
  starts_at: "",
  ends_at: "",
  venue_latitude: "",
  venue_longitude: "",
  geofence_radius_m: "",
  house_ids: [],
};

const transitions: Record<DesktopEventStatus, DesktopEventStatus[]> = {
  draft: ["scheduled", "cancelled"],
  scheduled: ["ongoing", "cancelled"],
  ongoing: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

function message(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function localDateTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function EventsPage({ canManage }: EventsPageProps) {
  const [events, setEvents] = useState<DesktopEvent[]>([]);
  const [houses, setHouses] = useState<DesktopHouse[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [formMode, setFormMode] = useState<"create" | DesktopEvent | null>(null);
  const [form, setForm] = useState<EventFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<DesktopEvent | null>(null);
  const [statusCandidate, setStatusCandidate] = useState<{
    event: DesktopEvent;
    status: DesktopEventStatus;
  } | null>(null);
  const [qr, setQr] = useState<DesktopEventQrToken | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void Promise.all([
      window.desktop.listEvents({
        page,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      }),
      window.desktop.listHouses(1),
    ]).then(([result, houseResult]) => {
      if (!active) return;
      setEvents(result.data);
      setLastPage(result.meta.last_page);
      setHouses(houseResult.data);
      setLoading(false);
    }).catch((requestError: unknown) => {
      if (!active) return;
      setError(message(requestError, "Events could not be loaded."));
      setLoading(false);
    });
    return () => { active = false; };
  }, [page, statusFilter, search, reloadKey]);

  function openCreate() {
    setFormMode("create");
    setForm(emptyForm);
    setFormError(null);
  }

  function openEdit(item: DesktopEvent) {
    setFormMode(item);
    setForm({
      title: item.title,
      description: item.description ?? "",
      venue_name: item.venue_name,
      starts_at: localDateTime(item.starts_at),
      ends_at: localDateTime(item.ends_at),
      venue_latitude: String(item.venue_latitude ?? ""),
      venue_longitude: String(item.venue_longitude ?? ""),
      geofence_radius_m: String(item.geofence_radius_m ?? ""),
      house_ids: item.houses?.map((house) => house.id) ?? [],
    });
    setFormError(null);
  }

  async function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const startsAt = new Date(form.starts_at);
    const endsAt = new Date(form.ends_at);
    if (
      Number.isNaN(startsAt.getTime()) ||
      Number.isNaN(endsAt.getTime()) ||
      endsAt <= startsAt
    ) {
      setFormError("The event end time must be later than its start time.");
      return;
    }
    const geofence = [form.venue_latitude, form.venue_longitude, form.geofence_radius_m];
    const hasGeofence = geofence.every((value) => value !== "");
    if (!hasGeofence && geofence.some((value) => value !== "")) {
      setFormError("Fill in latitude, longitude and radius together, or leave all three empty.");
      return;
    }
    const input: DesktopEventInput = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      venue_name: form.venue_name.trim(),
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      venue_latitude: hasGeofence ? Number(form.venue_latitude) : null,
      venue_longitude: hasGeofence ? Number(form.venue_longitude) : null,
      geofence_radius_m: hasGeofence ? Number(form.geofence_radius_m) : null,
      house_ids: form.house_ids,
    };
    setSaving(true);
    setFormError(null);
    try {
      if (formMode === "create") {
        await window.desktop.createEvent(input);
        setNotice("Event draft created.");
      } else if (formMode) {
        await window.desktop.updateEvent(formMode.id, input);
        setNotice("Event updated.");
      }
      setFormMode(null);
      setReloadKey((value) => value + 1);
    } catch (requestError) {
      setFormError(message(requestError, "The event could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  async function setEventStatus(item: DesktopEvent, status: DesktopEventStatus) {
    setError(null);
    try {
      await window.desktop.changeEventStatus(item.id, status);
      setNotice(`Event status changed to ${status}.`);
      setReloadKey((value) => value + 1);
    } catch (requestError) {
      setError(message(requestError, "The event status could not be changed."));
    }
  }

  async function deleteEvent(item: DesktopEvent) {
    setDeleteCandidate(null);
    setError(null);
    try {
      await window.desktop.deleteEvent(item.id);
      setNotice("Event deleted.");
      setReloadKey((value) => value + 1);
    } catch (requestError) {
      setError(message(requestError, "The event could not be deleted."));
    }
  }

  async function showQr(item: DesktopEvent) {
    setError(null);
    try {
      setQr(await window.desktop.getEventQrToken(item.id));
    } catch (requestError) {
      setError(message(requestError, "The rotating check-in code is unavailable."));
    }
  }

  async function refreshQr() {
    if (!qr) return;
    try {
      setQr(await window.desktop.getEventQrToken(qr.event_id));
    } catch (requestError) {
      setError(message(requestError, "The rotating check-in code could not be refreshed."));
    }
  }

  function updateField<K extends keyof EventFormState>(key: K, value: EventFormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  return (
    <section className="module-page" aria-labelledby="events-title">
      <header className="module-heading">
        <div>
          <h1 id="events-title">Event management</h1>
          <p className="module-description">Create event drafts and move them through the server-governed lifecycle.</p>
        </div>
        {canManage && <button className="primary-button" type="button" onClick={openCreate}>Create event</button>}
      </header>
      {notice && <div className="module-notice" role="status"><span>{notice}</span><button type="button" aria-label="Dismiss notice" onClick={() => setNotice(null)}>×</button></div>}
      {error && <p className="module-error" role="alert">{error}</p>}

      {qr && (
        <div className="module-confirm event-qr-panel" role="dialog" aria-labelledby="event-qr-title">
          <h2 id="event-qr-title">Rotating event check-in code</h2>
          <div className="event-qr-image">
            {/* The format the mobile app's scanner reads; the typed code below works on web and mobile. */}
            <QRCodeSVG value={`chub:v1:${qr.event_id}:${qr.token}`} size={200} level="M" marginSize={2} title="Check-in QR code" role="img" aria-label="Check-in QR code for students to scan in the mobile app" />
          </div>
          <p>Numeric code: <strong>{qr.short_code}</strong></p>
          <p>Token: <code>{qr.token}</code></p>
          <p>Expires: {new Date(qr.expires_at).toLocaleTimeString()}</p>
          <p>This code rotates every {qr.rotation_secs} seconds. Refresh to retrieve the current value.</p>
          <button className="quiet-button" type="button" onClick={() => void refreshQr()}>Refresh code</button>
          <button className="quiet-button" type="button" onClick={() => setQr(null)}>Close</button>
        </div>
      )}
      {statusCandidate && (
        <div className="module-confirm" role="alertdialog" aria-labelledby="event-status-confirm-title">
          <h2 id="event-status-confirm-title">Cancel {statusCandidate.event.title}?</h2>
          <p>Cancellation is an audited event lifecycle transition.</p>
          <button className="danger-button" type="button" onClick={() => {
            const candidate = statusCandidate;
            setStatusCandidate(null);
            void setEventStatus(candidate.event, candidate.status);
          }}>Confirm cancellation</button>
          <button className="quiet-button" type="button" onClick={() => setStatusCandidate(null)}>Keep event</button>
        </div>
      )}

      {formMode && (
        <form className="student-form" onSubmit={(event) => void saveEvent(event)}>
          <div className="student-form-heading">
            <h2>{formMode === "create" ? "Create event draft" : "Edit event"}</h2>
            <button type="button" className="quiet-button" disabled={saving} onClick={() => setFormMode(null)}>Cancel</button>
          </div>
          <div className="student-form-grid">
            <label>Event title<input required maxLength={200} value={form.title} onChange={(event) => updateField("title", event.target.value)} /></label>
            <label>Venue<input required maxLength={200} value={form.venue_name} onChange={(event) => updateField("venue_name", event.target.value)} /></label>
            <label>Starts at<input required type="datetime-local" value={form.starts_at} onChange={(event) => updateField("starts_at", event.target.value)} /></label>
            <label>Ends at<input required type="datetime-local" value={form.ends_at} onChange={(event) => updateField("ends_at", event.target.value)} /></label>
            <label>Venue latitude<input type="number" step="any" min={-90} max={90} value={form.venue_latitude} onChange={(event) => updateField("venue_latitude", event.target.value)} /></label>
            <label>Venue longitude<input type="number" step="any" min={-180} max={180} value={form.venue_longitude} onChange={(event) => updateField("venue_longitude", event.target.value)} /></label>
            <label>Geofence radius (m)<input type="number" step={1} min={10} max={5000} value={form.geofence_radius_m} onChange={(event) => updateField("geofence_radius_m", event.target.value)} /></label>
            <p className="event-description-field">QR check-in only works when all three geofence fields are set.</p>
            <label className="event-description-field">Description<textarea rows={3} value={form.description} onChange={(event) => updateField("description", event.target.value)} /></label>
          </div>
          <fieldset className="event-house-options">
            <legend>Participating houses</legend>
            {houses.map((house) => (
              <label key={house.id}>
                <input type="checkbox" checked={form.house_ids.includes(house.id)} onChange={(event) => updateField("house_ids", event.target.checked ? [...form.house_ids, house.id] : form.house_ids.filter((id) => id !== house.id))} />
                {house.name}
              </label>
            ))}
          </fieldset>
          {formError && <p className="module-error" role="alert">{formError}</p>}
          <div className="student-form-actions"><button className="primary-button" type="submit" disabled={saving || !form.house_ids.length}>{saving ? "Saving…" : "Save event"}</button></div>
        </form>
      )}

      <div className="student-toolbar">
        <label className="student-search"><span className="sr-only">Search events</span><input type="search" placeholder="Search events" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></label>
        <label><span className="sr-only">Filter by event status</span><select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}><option value="">All statuses</option>{(["draft", "scheduled", "ongoing", "completed", "cancelled"] as const).map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        <button className="quiet-button" type="button" onClick={() => setReloadKey((value) => value + 1)}>Refresh</button>
      </div>

      {loading ? <p className="module-state" role="status">Loading events…</p> : error && events.length === 0 ? null : events.length === 0 ? <p className="module-state">No events match these filters.</p> : (
        <>
          <div className="student-table-wrap">
            <table className="student-table">
              <thead><tr><th>Event</th><th>Venue</th><th>Schedule</th><th>Houses</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>{events.map((item) => (
                <tr key={item.id}>
                  <td>{item.title}</td>
                  <td>{item.venue_name}</td>
                  <td>{new Date(item.starts_at).toLocaleString()} – {new Date(item.ends_at).toLocaleString()}</td>
                  <td>{item.houses?.length ? <span className="house-list">{item.houses.map((house) => <HouseBadge key={house.id} name={house.name} colorHex={house.color_hex} />)}</span> : "—"}</td>
                  <td>{item.status}</td>
                  <td className="student-row-actions">
                    {canManage && <button className="quiet-button" type="button" onClick={() => openEdit(item)}>Edit</button>}
                    {canManage && item.status !== "draft" && item.status !== "completed" && item.status !== "cancelled" && <button className="quiet-button" type="button" onClick={() => void showQr(item)}>Check-in code</button>}
                    {canManage && transitions[item.status].map((next) => <button className="quiet-button" type="button" key={next} onClick={() => next === "cancelled" ? setStatusCandidate({ event: item, status: next }) : void setEventStatus(item, next)}>{next === "scheduled" ? "Publish" : `Mark ${next}`}</button>)}
                    {canManage && item.status === "draft" && <button className="danger-button" type="button" onClick={() => setDeleteCandidate(item)}>Delete</button>}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {deleteCandidate && <div className="module-confirm" role="alertdialog"><h2>Delete {deleteCandidate.title}?</h2><p>Events with attendance history are protected from deletion.</p><button className="danger-button" type="button" onClick={() => void deleteEvent(deleteCandidate)}>Confirm delete</button><button className="quiet-button" type="button" onClick={() => setDeleteCandidate(null)}>Cancel</button></div>}
          <div className="student-pagination"><span>Page {page} of {lastPage}</span><div><button className="quiet-button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button className="quiet-button" disabled={page >= lastPage} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>
        </>
      )}
    </section>
  );
}
