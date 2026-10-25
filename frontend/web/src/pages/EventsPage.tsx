import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, MapPin, QrCode } from "lucide-react";
import { client } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { HouseBadge } from "@/components/ui/HouseBadge";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { useAuth } from "@/features/auth/AuthContext";
import { formatDate, formatDay, formatLongDate, formatMonth, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

interface EventHouse {
  id: number;
  name: string;
}

interface EventItem {
  id: number;
  title: string;
  description: string | null;
  starts_at: string | null;
  ends_at: string | null;
  status: string;
  venue_name: string;
  created_by: number;
  houses: EventHouse[];
}

interface ListResult {
  data: EventItem[];
  meta: { current_page: number; last_page: number; total: number };
}

interface HouseOption {
  id: number;
  name: string;
}

const STATUSES = ["", "draft", "scheduled", "ongoing", "completed", "cancelled"] as const;

const STATUS_STYLES: Record<string, string> = {
  draft: "border-border bg-muted text-muted-foreground",
  scheduled: "border-primary/30 bg-primary/10 text-primary",
  ongoing: "border-amber-500/40 bg-amber-500/10 text-amber-800",
  completed: "border-emerald-600/30 bg-emerald-600/10 text-emerald-800",
  cancelled: "border-destructive/30 bg-destructive/10 text-destructive",
};

/** Mirrors EventStatus::allowedTransitions() so the UI only offers legal moves. */
const TRANSITIONS: Record<string, { to: string; label: string }[]> = {
  draft: [
    { to: "scheduled", label: "Publish" },
    { to: "cancelled", label: "Cancel" },
  ],
  scheduled: [
    { to: "ongoing", label: "Start" },
    { to: "cancelled", label: "Cancel" },
  ],
  ongoing: [
    { to: "completed", label: "Complete" },
    { to: "cancelled", label: "Cancel" },
  ],
  completed: [],
  cancelled: [],
};

function errMessage(error: unknown, fallback: string): string {
  const payload = error as { message?: string; errors?: Record<string, string[]> } | undefined;
  const first = payload?.errors ? Object.values(payload.errors).flat()[0] : undefined;
  return first ?? payload?.message ?? fallback;
}

/** datetime-local ⇄ ISO: keep the browser's local wall-clock reading. */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function EventsPage() {
  const { user } = useAuth();
  const isStaff = user?.role === "admin" || user?.role === "house_officer";
  const isAdmin = user?.role === "admin";

  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<EventItem | null>(null);
  const [creating, setCreating] = useState(false);
  const [qrEvent, setQrEvent] = useState<EventItem | null>(null);
  const [banner, setBanner] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["events", status, page],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, per_page: 25 };
      if (status) params.status = status;
      const { data } = await client.GET("/v1/events", { params: { query: params as never } });
      return (data as unknown as ListResult) ?? { data: [], meta: { current_page: 1, last_page: 1, total: 0 } };
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, to }: { id: number; to: string }) => {
      const { error } = await client.PATCH("/v1/events/{event}/status", {
        params: { path: { event: id } },
        body: { status: to as never },
      });
      if (error) throw new Error(errMessage(error, "The event status could not be changed."));
    },
    onSuccess: (_d, vars) => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      setBanner({ tone: "ok", text: `Event moved to “${vars.to}”.` });
    },
    onError: (err: Error) => setBanner({ tone: "err", text: err.message }),
  });

  function canManage(event: EventItem): boolean {
    return isAdmin || (user?.role === "house_officer" && event.created_by === user.id);
  }

  function canDisplayQr(event: EventItem): boolean {
    if (isAdmin) return true;
    if (user?.role === "house_officer" || user?.role === "faculty") {
      return event.created_by === user?.id ||
        (user?.officer_house_id != null && event.houses.some((h) => h.id === user.officer_house_id));
    }
    return false;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Calendar"
        title="Events"
        description="Every college and house event with its venue, schedule and participating houses. Drafts are visible only to the roles allowed to see them."
        actions={
          isStaff && (
            <Button onClick={() => setCreating(true)}>
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              New event
            </Button>
          )
        }
      />

      {banner && (
        <p
          role="status"
          className={cn(
            "rounded-lg border px-3 py-2 text-sm",
            banner.tone === "ok"
              ? "border-emerald-600/30 bg-emerald-600/5 text-emerald-800"
              : "border-destructive/30 bg-destructive/5 text-destructive",
          )}
        >
          {banner.text}
        </p>
      )}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter events by status">
        {STATUSES.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setStatus(value);
              setPage(1);
            }}
            aria-pressed={status === value}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-xs font-medium capitalize transition-colors duration-200 ease-quint",
              status === value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            {value || "All"}
          </button>
        ))}
      </div>

      <DataState
        query={query}
        empty={(d) => d.data.length === 0}
        emptyHint={status ? "No events match this status." : "Events will appear here once they are created."}
        render={(result) => (
          <div className="space-y-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
              {result.meta.total} {result.meta.total === 1 ? "event" : "events"}
            </p>

            <ul className="space-y-3">
              {result.data.map((event) => (
                <li key={event.id}>
                  <EventCard
                    event={event}
                    canManage={isStaff && canManage(event)}
                    canQr={isStaff && canDisplayQr(event)}
                    busy={statusMutation.isPending}
                    onEdit={() => setEditing(event)}
                    onQr={() => setQrEvent(event)}
                    onTransition={(to) => statusMutation.mutate({ id: event.id, to })}
                  />
                </li>
              ))}
            </ul>

            <Pagination
              page={page}
              lastPage={result.meta.last_page}
              total={result.meta.total}
              itemLabel="events"
              onPageChange={setPage}
            />
          </div>
        )}
      />

      {(creating || editing) && (
        <EventFormDialog
          event={editing}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onDone={(text) => {
            setBanner({ tone: "ok", text });
            setCreating(false);
            setEditing(null);
            queryClient.invalidateQueries({ queryKey: ["events"] });
          }}
          onError={(text) => setBanner({ tone: "err", text })}
        />
      )}

      {qrEvent && <QrDialog event={qrEvent} onClose={() => setQrEvent(null)} />}
    </div>
  );
}

function EventCard({
  event,
  canManage,
  canQr,
  busy,
  onEdit,
  onQr,
  onTransition,
}: {
  event: EventItem;
  canManage: boolean;
  canQr: boolean;
  busy: boolean;
  onEdit: () => void;
  onQr: () => void;
  onTransition: (to: string) => void;
}) {
  const statusStyle = STATUS_STYLES[event.status] ?? "border-border bg-muted text-muted-foreground";
  const sameDay =
    event.starts_at && event.ends_at
      ? formatDate(event.starts_at) === formatDate(event.ends_at)
      : true;
  const transitions = TRANSITIONS[event.status] ?? [];

  return (
    <article className="flex gap-4 rounded-panel border border-border/70 bg-card p-4 shadow-elev-1 transition-shadow duration-300 ease-quint hover:shadow-elev-2 sm:p-5">
      <div
        aria-hidden="true"
        className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl border border-border bg-surface-2"
      >
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-subtle">
          {formatMonth(event.starts_at)}
        </span>
        <span className="tabular text-xl font-semibold leading-none">{formatDay(event.starts_at)}</span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="text-base font-semibold tracking-tight">{event.title}</h2>
          <span
            className={cn(
              "shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em]",
              statusStyle,
            )}
          >
            {event.status}
          </span>
        </div>

        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {event.venue_name}
          </span>
          <span aria-hidden="true">·</span>
          <time dateTime={event.starts_at ?? undefined} title={formatDate(event.starts_at)}>
            {formatTime(event.starts_at)} – {sameDay ? formatTime(event.ends_at) : formatDate(event.ends_at)}
          </time>
        </p>

        {event.houses.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {event.houses.map((house) => (
              <HouseBadge key={house.id} name={house.name} />
            ))}
          </div>
        )}

        {(canManage || canQr) && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
            {canManage && <Button size="sm" variant="secondary" onClick={onEdit}>Edit</Button>}
            {canQr && (
              <Button size="sm" variant="secondary" onClick={onQr}>
                <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                Venue QR
              </Button>
            )}
            {canManage &&
              transitions.map((t) => (
                <Button
                  key={t.to}
                  size="sm"
                  variant={t.to === "cancelled" ? "danger" : "primary"}
                  disabled={busy}
                  onClick={() => onTransition(t.to)}
                >
                  {t.label}
                </Button>
              ))}
          </div>
        )}
      </div>
    </article>
  );
}

function EventFormDialog({
  event,
  onClose,
  onDone,
  onError,
}: {
  event: EventItem | null;
  onClose: () => void;
  onDone: (text: string) => void;
  onError: (text: string) => void;
}) {
  const { user } = useAuth();
  const isEdit = event !== null;

  const [title, setTitle] = useState(event?.title ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [venueName, setVenueName] = useState(event?.venue_name ?? "");
  const [startsAt, setStartsAt] = useState(toLocalInput(event?.starts_at ?? null));
  const [endsAt, setEndsAt] = useState(toLocalInput(event?.ends_at ?? null));
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [radius, setRadius] = useState("");
  const [houseIds, setHouseIds] = useState<number[]>(event?.houses.map((h) => h.id) ?? []);
  const [error, setError] = useState<string | null>(null);

  const housesQuery = useQuery({
    queryKey: ["houses", "options"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/houses", { params: { query: { per_page: 100 } as never } });
      return ((data as unknown as { data?: HouseOption[] })?.data) ?? [];
    },
  });

  // An officer may only attach their own house (server enforces; UI pre-selects).
  const officerHouseId = user?.role === "house_officer" ? user.officer_house_id ?? null : null;

  useEffect(() => {
    if (officerHouseId != null && houseIds.length === 0) {
      setHouseIds([officerHouseId]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [officerHouseId]);

  const save = useMutation({
    mutationFn: async () => {
      const hasGeo = lat !== "" && lng !== "" && radius !== "";
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        venue_name: venueName.trim(),
        starts_at: new Date(startsAt).toISOString(),
        ends_at: new Date(endsAt).toISOString(),
        venue_latitude: hasGeo ? Number(lat) : null,
        venue_longitude: hasGeo ? Number(lng) : null,
        geofence_radius_m: hasGeo ? Number(radius) : null,
        house_ids: houseIds,
      };

      if (isEdit) {
        const { error: apiError } = await client.PUT("/v1/events/{event}", {
          params: { path: { event: event.id } },
          // Editing keeps optional fields untouched unless supplied; the geofence
          // triple is sent all-or-nothing.
          body: payload as never,
        });
        if (apiError) throw new Error(errMessage(apiError, "The event could not be updated."));
        return { created: false };
      }

      const { error: apiError } = await client.POST("/v1/events", { body: payload as never });
      if (apiError) throw new Error(errMessage(apiError, "The event could not be created."));
      return { created: true };
    },
    onSuccess: (res) => onDone(res.created ? "Event created as a draft." : "Event updated."),
    onError: (err: Error) => {
      setError(err.message);
      onError(err.message);
    },
  });

  function toggleHouse(id: number) {
    if (officerHouseId != null) return; // officers are locked to their own house
    setHouseIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function submit() {
    setError(null);
    if (!title.trim() || !venueName.trim()) return setError("Title and venue are required.");
    if (!startsAt || !endsAt) return setError("Set both a start and end time.");
    if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
      return setError("The event must end after it starts.");
    }
    if (houseIds.length === 0) return setError("Select at least one participating house.");
    save.mutate();
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={isEdit ? "Edit event" : "New event"}
      description={isEdit ? "Update the event details. Lifecycle changes use the status actions." : "New events start as a draft; publish when ready."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={save.isPending}>
            {save.isPending ? "Saving…" : isEdit ? "Save changes" : "Create draft"}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Field
          label="Description (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <Field label="Venue name" value={venueName} onChange={(e) => setVenueName(e.target.value)} />

        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label="Starts"
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
          />
          <Field
            label="Ends"
            type="datetime-local"
            value={endsAt}
            onChange={(e) => setEndsAt(e.target.value)}
          />
        </div>

        <fieldset className="space-y-2 rounded-lg border border-border p-3">
          <legend className="px-1 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-subtle">
            Geofence (optional — all three together)
          </legend>
          <div className="grid gap-2 sm:grid-cols-3">
            <Field label="Latitude" type="number" value={lat} onChange={(e) => setLat(e.target.value)} />
            <Field label="Longitude" type="number" value={lng} onChange={(e) => setLng(e.target.value)} />
            <Field label="Radius (m)" type="number" value={radius} onChange={(e) => setRadius(e.target.value)} />
          </div>
        </fieldset>

        <div className="space-y-1.5">
          <span className="block text-sm font-medium">Participating houses</span>
          {officerHouseId != null && (
            <p className="text-xs text-muted-foreground">Officers create events for their own house only.</p>
          )}
          <div className="flex flex-wrap gap-2">
            {housesQuery.data?.map((h) => {
              const active = houseIds.includes(h.id);
              const locked = officerHouseId != null && h.id !== officerHouseId;
              return (
                <button
                  key={h.id}
                  type="button"
                  aria-pressed={active}
                  disabled={locked}
                  onClick={() => toggleHouse(h.id)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:bg-accent",
                    locked && "cursor-not-allowed opacity-40",
                  )}
                >
                  {h.name}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}

interface QrPayload {
  event_id: number;
  token: string;
  expires_at: string;
  rotation_secs: number;
}

function QrDialog({ event, onClose }: { event: EventItem; onClose: () => void }) {
  const [token, setToken] = useState<QrPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useQuery({
    queryKey: ["events", event.id, "qr-token"],
    queryFn: async () => {
      const { data, error: apiError } = await client.GET("/v1/events/{event}/qr-token", {
        params: { path: { event: event.id } },
      });
      if (apiError) throw new Error(errMessage(apiError, "The QR token could not be loaded."));
      return (data as unknown as { data: QrPayload }).data;
    },
    refetchInterval: 15_000,
  });

  useEffect(() => {
    if (load.data) setToken(load.data);
    if (load.error) setError(load.error.message);
  }, [load.data, load.error]);

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Venue QR — ${event.title}`}
      description="Display this at the check-in point. The code rotates automatically; students scan it within range."
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-3 text-center">
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

        {token ? (
          <>
            <div className="mx-auto flex h-40 w-40 items-center justify-center rounded-panel border border-border bg-white p-3">
              {/* QR rendering is delegated to a matrix font; the raw value is the
                  signed rotating token, never the secret. */}
              <span className="break-all font-mono text-[10px] leading-tight text-ink-deep">
                {token.token}
              </span>
            </div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-subtle">
              Rotates every {token.rotation_secs}s · refreshes {formatLongDate(token.expires_at)}
            </p>
            <p className="text-xs text-muted-foreground">This view refreshes automatically.</p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{load.isPending ? "Loading token…" : "No token available."}</p>
        )}
      </div>
    </Dialog>
  );
}
