import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, MapPin, QrCode, RefreshCw, Search } from "lucide-react";
import { client } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { Banner } from "@/components/ui/Banner";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DataState } from "@/components/ui/DataState";
import { Dialog } from "@/components/ui/Dialog";
import { ExportButton } from "@/components/ui/ExportButton";
import { Field } from "@/components/ui/Field";
import { FilterBar } from "@/components/ui/FilterBar";
import { HouseBadge } from "@/components/ui/HouseBadge";
import { IconButton } from "@/components/ui/IconButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { Segmented } from "@/components/ui/Segmented";
import { Skeleton } from "@/components/ui/Skeleton";
import { useQrToken } from "@/features/attendance/api";
import { useAuth } from "@/features/auth/AuthContext";
import { QRCodeSVG } from "qrcode.react";
import { formatDate, formatDay, formatMonth, formatTime } from "@/lib/format";
import { rangeTo } from "@/lib/ranges";
import { groupEvents } from "@/lib/eventGroups";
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

/** Which side of "now" the list covers; maps to the API's from/to window. */
type EventWindow = "upcoming" | "past" | "all";

const WINDOW_OPTIONS = [
  { value: "upcoming" as const, label: "Upcoming" },
  { value: "past" as const, label: "Past" },
  { value: "all" as const, label: "All dates" },
];

const STATUS_OPTIONS = STATUSES.map((value) => ({
  value,
  label: value ? value.charAt(0).toUpperCase() + value.slice(1) : "All",
}));

const STATUS_STYLES: Record<string, string> = {
  draft: "border-border bg-surface-2 text-muted-foreground",
  scheduled: "border-primary/30 bg-primary/10 text-primary",
  ongoing: "border-warning-line bg-warning-wash text-warning",
  completed: "border-primary/30 bg-primary/10 text-primary",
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

/** What each lifecycle move actually does, stated before the user commits. */
const MOVE_COPY: Record<string, { title: string; body: string; label: string }> = {
  scheduled: {
    title: "Publish this event?",
    body: "Publishing makes the event visible on the calendar and opens it to the participating houses. It can still be cancelled afterwards.",
    label: "Publish event",
  },
  ongoing: {
    title: "Start this event?",
    body: "Starting marks the event as running. Students may begin checking in with the venue QR while it is ongoing.",
    label: "Start event",
  },
  completed: {
    title: "Complete this event?",
    body: "Completing closes the event for check-in. The attendance already recorded stays on file and can still be corrected with a reason.",
    label: "Complete event",
  },
  cancelled: {
    title: "Cancel this event?",
    body: "Cancelling closes the event for check-in and cannot be reversed from this screen. Attendance already recorded is kept and stays auditable.",
    label: "Cancel event",
  },
};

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
  const [dateWindow, setDateWindow] = useState<EventWindow>("upcoming");
  const [search, setSearch] = useState("");
  const [houseFilter, setHouseFilter] = useState("");
  const [perPage, setPerPage] = useState(25);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<EventItem | null>(null);
  const [creating, setCreating] = useState(false);
  const [qrEvent, setQrEvent] = useState<EventItem | null>(null);
  const [banner, setBanner] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  // A lifecycle move awaits explicit confirmation before it is sent.
  const [confirmMove, setConfirmMove] = useState<{ event: EventItem; to: string } | null>(null);

  const queryClient = useQueryClient();

  const housesQuery = useQuery({
    queryKey: ["houses", "options"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/houses", {
        params: { query: { per_page: 100 } as never },
      });
      return (data as unknown as { data?: HouseOption[] })?.data ?? [];
    },
  });

  const hasFilters =
    Boolean(status) || Boolean(search) || Boolean(houseFilter) || dateWindow !== "upcoming";

  function clearFilters() {
    setStatus("");
    setSearch("");
    setHouseFilter("");
    setDateWindow("upcoming");
    setPage(1);
  }

  const query = useQuery({
    queryKey: ["events", status, dateWindow, search, houseFilter, page, perPage],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, per_page: perPage };
      if (status) params.status = status;
      if (search) params.search = search;
      if (houseFilter) params.house_id = houseFilter;
      if (dateWindow === "upcoming") params.from = rangeTo();
      if (dateWindow === "past") params.to = rangeTo();
      const { data, error } = await client.GET("/v1/events", {
        params: { query: params as never },
      });
      if (error) throw new Error(errMessage(error, "The event list could not be loaded."));
      return (
        (data as unknown as ListResult) ?? {
          data: [],
          meta: { current_page: 1, last_page: 1, total: 0 },
        }
      );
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
      setConfirmMove(null);
    },
    onError: (err: Error) => {
      setBanner({ tone: "err", text: err.message });
      setConfirmMove(null);
    },
  });

  function canManage(event: EventItem): boolean {
    return isAdmin || (user?.role === "house_officer" && event.created_by === user.id);
  }

  function canDisplayQr(event: EventItem): boolean {
    if (isAdmin) return true;
    if (user?.role === "house_officer" || user?.role === "faculty") {
      return (
        event.created_by === user?.id ||
        (user?.officer_house_id != null && event.houses.some((h) => h.id === user.officer_house_id))
      );
    }
    return false;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Calendar"
        title="Events"
        description="College and house events. Live events come first."
        actions={
          <>
            <IconButton
              label="Refresh events"
              icon={RefreshCw}
              busy={query.isFetching}
              onClick={() => query.refetch()}
            />
            {isStaff && (
              <Button onClick={() => setCreating(true)}>
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                New event
              </Button>
            )}
          </>
        }
      />

      {banner && (
        <Banner tone={banner.tone} onDismiss={() => setBanner(null)}>
          {banner.text}
        </Banner>
      )}

      <div className="space-y-3">
        <FilterBar label="Filter events" onClear={clearFilters} clearDisabled={!hasFilters}>
          <div className="relative w-full sm:w-56">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search events by title or venue"
              placeholder="Search title or venue…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="control rounded-full pl-9 pr-3"
            />
          </div>

          <select
            aria-label="Filter by house"
            value={houseFilter}
            onChange={(e) => {
              setHouseFilter(e.target.value);
              setPage(1);
            }}
            className="control h-9 w-auto pr-8"
          >
            <option value="">All houses</option>
            {(housesQuery.data ?? []).map((house) => (
              <option key={house.id} value={house.id}>
                {house.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by date window"
            value={dateWindow}
            onChange={(e) => {
              setDateWindow(e.target.value as EventWindow);
              setPage(1);
            }}
            className="control h-9 w-auto pr-8"
          >
            {WINDOW_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </FilterBar>

        <Segmented
          label="Filter events by status"
          options={STATUS_OPTIONS}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
      </div>

      <DataState
        query={query}
        empty={(d) => d.data.length === 0}
        emptyHint={
          hasFilters
            ? "No events match these filters. Clear one to widen the search."
            : "Events will appear here once they are created."
        }
        render={(result) => (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] font-semibold text-ink-subtle">
                {result.meta.total} {result.meta.total === 1 ? "event" : "events"}
                {hasFilters && " matching"}
              </p>
              <ExportButton
                filename="events-page.csv"
                label="Export"
                rows={result.data}
                columns={[
                  { header: "Title", value: (e) => e.title },
                  { header: "Status", value: (e) => e.status },
                  { header: "Starts", value: (e) => e.starts_at ?? "" },
                  { header: "Ends", value: (e) => e.ends_at ?? "" },
                  { header: "Venue", value: (e) => e.venue_name },
                  { header: "Houses", value: (e) => e.houses.map((h) => h.name).join(" / ") },
                ]}
              />
            </div>

            {groupEvents(result.data, { soonestFirst: dateWindow === "upcoming" }).map((group) => (
              <section key={group.label} aria-label={group.label} className="space-y-2">
                <h2 className="text-xl">{group.label}</h2>
                <ul
                  className={cn(
                    "divide-y divide-border overflow-hidden rounded-panel border border-border bg-card",
                    group.live && "border-l-4 border-l-cisc-yellow",
                  )}
                >
                  {group.events.map((event) => (
                    <li key={event.id}>
                      <EventRow
                        event={event}
                        canManage={isStaff && canManage(event)}
                        canQr={isStaff && canDisplayQr(event)}
                        busy={statusMutation.isPending}
                        onEdit={() => setEditing(event)}
                        onQr={() => setQrEvent(event)}
                        onTransition={(to) => setConfirmMove({ event, to })}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            <Pagination
              page={page}
              lastPage={result.meta.last_page}
              total={result.meta.total}
              itemLabel="events"
              onPageChange={setPage}
              perPage={perPage}
              onPerPageChange={(size) => {
                setPerPage(size);
                setPage(1);
              }}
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

      {confirmMove && (
        <ConfirmDialog
          title={MOVE_COPY[confirmMove.to]?.title ?? `Change status to “${confirmMove.to}”?`}
          description={confirmMove.event.title}
          body={MOVE_COPY[confirmMove.to]?.body}
          confirmLabel={MOVE_COPY[confirmMove.to]?.label ?? "Confirm"}
          tone={confirmMove.to === "cancelled" ? "danger" : "primary"}
          pending={statusMutation.isPending}
          onConfirm={() => statusMutation.mutate({ id: confirmMove.event.id, to: confirmMove.to })}
          onClose={() => setConfirmMove(null)}
        />
      )}
    </div>
  );
}

function EventRow({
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
  const statusStyle =
    STATUS_STYLES[event.status] ?? "border-border bg-surface-2 text-muted-foreground";
  const sameDay =
    event.starts_at && event.ends_at
      ? formatDate(event.starts_at) === formatDate(event.ends_at)
      : true;
  const transitions = TRANSITIONS[event.status] ?? [];

  return (
    <article className="flex gap-4 p-4 transition-colors hover:bg-surface-2">
      <div aria-hidden="true" className="agenda-date w-12 shrink-0 pt-0.5">
        {formatDay(event.starts_at)}
        <span>{formatMonth(event.starts_at)}</span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="text-[1.125rem]">{event.title}</h3>
          <span
            className={cn(
              "shrink-0 rounded-full border px-2.5 py-0.5 text-[13px] font-semibold capitalize",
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
                    <time dateTime={event.starts_at ?? undefined} title={formatDate(event.starts_at)}>
            {formatTime(event.starts_at)} –{" "}
            {sameDay ? formatTime(event.ends_at) : formatDate(event.ends_at)}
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
            {canManage && (
              <Button size="sm" variant="secondary" onClick={onEdit}>
                Edit
              </Button>
            )}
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
      const { data } = await client.GET("/v1/houses", {
        params: { query: { per_page: 100 } as never },
      });
      return (data as unknown as { data?: HouseOption[] })?.data ?? [];
    },
  });

  // An officer may only attach their own house (server enforces; UI pre-selects).
  const officerHouseId = user?.role === "house_officer" ? (user.officer_house_id ?? null) : null;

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
      description={
        isEdit
          ? "Update the event details. Lifecycle changes use the status actions."
          : "New events start as a draft; publish when ready."
      }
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
        <Field
          label="Venue name"
          value={venueName}
          onChange={(e) => setVenueName(e.target.value)}
        />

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

        <fieldset className="space-y-2 rounded-xl border border-border bg-surface-2/25 p-3">
          <legend className="px-1 text-[13px] font-semibold text-ink-subtle">
            Geofence (optional — all three together)
          </legend>
          <div className="grid gap-2 sm:grid-cols-3">
            <Field
              label="Latitude"
              type="number"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
            />
            <Field
              label="Longitude"
              type="number"
              value={lng}
              onChange={(e) => setLng(e.target.value)}
            />
            <Field
              label="Radius (m)"
              type="number"
              value={radius}
              onChange={(e) => setRadius(e.target.value)}
            />
          </div>
        </fieldset>

        <div className="space-y-1.5">
          <span className="block text-sm font-medium">Participating houses</span>
          {officerHouseId != null && (
            <p className="text-xs text-muted-foreground">
              Officers create events for their own house only.
            </p>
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
                      : "border-border bg-surface-2 text-muted-foreground hover:bg-surface-3 hover:text-foreground",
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
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}

function QrDialog({ event, onClose }: { event: EventItem; onClose: () => void }) {
  const qrQuery = useQrToken(event.id);
  // The QR encodes a check-in deep link carrying the rotating token, so a phone
  // camera opens the student check-in screen pre-filled. The token is minted
  // server-side; this view only displays it.
  const value = qrQuery.data
    ? `${window.location.origin}/check-in?event=${qrQuery.data.event_id}&token=${qrQuery.data.token}`
    : "";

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
        {qrQuery.isError && (
          <p role="alert" className="text-sm text-destructive">
            {qrQuery.error.message}
          </p>
        )}

        {qrQuery.data ? (
          <>
            <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-panel border border-border bg-white p-3">
              {/* Real, scannable QR of the signed rotating token — never the secret. */}
              <QRCodeSVG
                value={value}
                size={184}
                level="M"
                marginSize={1}
                title={`Check-in QR for ${event.title}`}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              Can't scan? Type{" "}
              <strong className="font-mono text-lg tracking-[0.2em] text-foreground">
                {qrQuery.data.short_code}
              </strong>
            </p>
            <p className="text-[13px] font-semibold text-ink-subtle">
              Rotates every {qrQuery.data.rotation_secs}s ·{" "}
              <QrCountdown
                expiresAt={qrQuery.data.expires_at}
                rotationSecs={qrQuery.data.rotation_secs}
                fetching={qrQuery.isFetching}
              />
            </p>
            <p className="text-xs text-muted-foreground">This view refreshes automatically.</p>
          </>
        ) : (
          !qrQuery.isError && (
            <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-panel border border-dashed border-border bg-surface-2">
              <Skeleton className="h-40 w-40" />
            </div>
          )
        )}
        <p className="sr-only" aria-live="polite">
          {qrQuery.data ? "QR code updated for the current check-in window." : "Loading QR token."}
        </p>
      </div>
    </Dialog>
  );
}

/**
 * Seconds remaining on the current token, recomputed from `expires_at` rather
 * than counted down locally, so a clock that drifts or a suspended tab cannot
 * display a window that has already closed as still valid.
 */
function QrCountdown({
  expiresAt,
  rotationSecs,
  fetching,
}: {
  expiresAt: string;
  rotationSecs: number;
  fetching: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (fetching) {
    return (
      <span role="status" className="normal-case tracking-normal">
        Refreshing code…
      </span>
    );
  }

  const remaining = Math.ceil((Date.parse(expiresAt) - now) / 1000);

  if (Number.isNaN(remaining)) {
    return <span>Refresh time unavailable</span>;
  }

  if (remaining <= 0) {
    return (
      <span role="status" className="font-medium text-destructive normal-case tracking-normal">
        Code expired — refreshing. Do not scan this image.
      </span>
    );
  }

  /* Keep the whole window readable: show minutes only when one is left. */
  const urgent = remaining <= 5;

  return (
    <span
      role="timer"
      aria-live="off"
      className={cn("tabular normal-case tracking-normal", urgent && "font-medium text-warning")}
    >
      refreshes in{" "}
      {remaining >= 60 ? `${Math.floor(remaining / 60)}m ${remaining % 60}s` : `${remaining}s`}
      {urgent ? " — hold the scan steady" : null}
      <span className="sr-only"> (rotation window {rotationSecs} seconds)</span>
    </span>
  );
}
