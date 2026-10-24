import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { client } from "@/api/client";
import { DataState } from "@/components/ui/DataState";

interface HouseRow {
  house_id: number;
  name: string;
}

interface HouseSummary {
  house_id: number;
  present: number;
}

interface EventOption {
  id: number;
  title: string;
  status: string;
}

export function AttendancePage() {
  const [eventId, setEventId] = useState<number | null>(null);

  const eventsQuery = useQuery({
    queryKey: ["events", "select"],
    queryFn: async () => {
      // Scramble doesn't emit query params for resource-index routes; cast to bypass.
      const { data } = await client.GET("/v1/events", { params: { query: { per_page: 100, status: "completed" } as never } });
      const body = data as unknown as { data?: EventOption[] };
      return body?.data ?? [];
    },
  });

  const housesQuery = useQuery({
    queryKey: ["houses", "select"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/houses", { params: { query: { per_page: 100 } as never } });
      const body = data as unknown as { data?: HouseRow[] };
      return body?.data ?? [];
    },
  });

  const summaryQuery = useQuery({
    queryKey: ["attendance", "summary", eventId],
    enabled: eventId !== null,
    queryFn: async () => {
      const { data } = await client.GET("/v1/events/{event}/attendance/summary", {
        params: { path: { event: eventId! } },
      });
      // Endpoint returns {event_id, total, by_house: [{house_id, present}]}.
      const body = data as unknown as { by_house?: HouseSummary[] };
      return body?.by_house ?? [];
    },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Attendance</h1>

      <DataState
        query={eventsQuery}
        empty={(d) => d.length === 0}
        render={(events) => (
          <select
            value={eventId ?? ""}
            onChange={(e) => setEventId(e.target.value ? Number(e.target.value) : null)}
            aria-label="Select event for attendance"
            className="rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">Select a completed event…</option>
            {events.map((evt) => (
              <option key={evt.id} value={evt.id}>{evt.title}</option>
            ))}
          </select>
        )}
      />

      {eventId !== null && (
        <DataState
          query={summaryQuery}
          empty={(d) => d.length === 0}
          render={(summaries) => (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="px-3 py-2 font-medium">House</th>
                    <th className="px-3 py-2 font-medium">Present</th>
                  </tr>
                </thead>
                <tbody>
                  {summaries.map((s) => (
                    <tr key={s.house_id} className="border-t border-border">
                      <td className="px-3 py-2">
                        {housesQuery.data?.find((h) => h.house_id === s.house_id)?.name ?? `House #${s.house_id}`}
                      </td>
                      <td className="px-3 py-2">{s.present}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        />
      )}
    </div>
  );
}
