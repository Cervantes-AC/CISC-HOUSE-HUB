import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { client } from "@/api/client";
import { DataState } from "@/components/ui/DataState";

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

/** Format an ISO timestamp as a short Manila-time date + time string. */
function formatEventTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-PH", {
    timeZone: "Asia/Manila",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

interface ListResult {
  data: EventItem[];
  meta: { current_page: number; last_page: number; total: number };
}

const STATUSES = ["", "draft", "scheduled", "ongoing", "completed", "cancelled"] as const;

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
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Events</h1>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter events by status">
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => { setStatus(s); setPage(1); }}
            className={`rounded-full border px-3 py-1 text-xs transition-colors ${
              status === s
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border hover:bg-accent"
            }`}
          >
            {s || "All"}
          </button>
        ))}
      </div>

      <DataState
        query={query}
        empty={(d) => d.data.length === 0}
        render={(result) => (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">{result.meta.total} events</p>
            {result.data.map((evt) => (
              <div key={evt.id} className="rounded-lg border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-medium">{evt.title}</h3>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs capitalize">
                    {evt.status}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {evt.venue_name} · {formatEventTime(evt.starts_at)} – {formatEventTime(evt.ends_at)}
                </p>
                {evt.houses.length > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Houses: {evt.houses.map((h) => h.name).join(", ")}
                  </p>
                )}
              </div>
            ))}
            {result.meta.last_page > 1 && (
              <div className="flex items-center gap-2 text-sm">
                <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded border px-2 py-1 disabled:opacity-50">Prev</button>
                <span>Page {result.meta.current_page}/{result.meta.last_page}</span>
                <button disabled={page >= result.meta.last_page} onClick={() => setPage((p) => p + 1)} className="rounded border px-2 py-1 disabled:opacity-50">Next</button>
              </div>
            )}
          </div>
        )}
      />
    </div>
  );
}
