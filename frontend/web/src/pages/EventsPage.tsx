import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MapPin } from "lucide-react";
import { client } from "@/api/client";
import { DataState } from "@/components/ui/DataState";
import { HouseBadge } from "@/components/ui/HouseBadge";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { formatDate, formatDay, formatMonth, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

interface EventItem {
  id: number;
  title: string;
  description: string | null;
  // Backend EventResource exposes ISO timestamps, not split date/time fields.
  starts_at: string | null;
  ends_at: string | null;
  status: string;
  venue_name: string;
  houses: { id: number; name: string }[];
}

interface ListResult {
  data: EventItem[];
  meta: { current_page: number; last_page: number; total: number };
}

const STATUSES = ["", "draft", "scheduled", "ongoing", "completed", "cancelled"] as const;

/** Status is text; the tint only reinforces it. */
const STATUS_STYLES: Record<string, string> = {
  draft: "border-border bg-muted text-muted-foreground",
  scheduled: "border-primary/30 bg-primary/10 text-primary",
  ongoing: "border-amber-500/40 bg-amber-500/10 text-amber-800",
  completed: "border-emerald-600/30 bg-emerald-600/10 text-emerald-800",
  cancelled: "border-destructive/30 bg-destructive/10 text-destructive",
};

export function EventsPage() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ["events", status, page],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, per_page: 25 };
      if (status) params.status = status;
      // Scramble doesn't emit query params for resource-index routes; cast to bypass.
      const { data } = await client.GET("/v1/events", { params: { query: params as never } });
      return (data as unknown as ListResult) ?? { data: [], meta: { current_page: 1, last_page: 1, total: 0 } };
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Calendar"
        title="Events"
        description="Every college and house event with its venue, schedule and participating houses. Drafts are visible only to the roles allowed to see them."
      />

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
                  <EventCard event={event} />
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
    </div>
  );
}

function EventCard({ event }: { event: EventItem }) {
  const statusStyle = STATUS_STYLES[event.status] ?? "border-border bg-muted text-muted-foreground";
  const sameDay =
    event.starts_at && event.ends_at
      ? formatDate(event.starts_at) === formatDate(event.ends_at)
      : true;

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
      </div>
    </article>
  );
}
