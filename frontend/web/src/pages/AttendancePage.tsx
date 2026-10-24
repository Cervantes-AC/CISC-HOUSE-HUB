import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { client } from "@/api/client";
import { DataState } from "@/components/ui/DataState";

interface HouseSummary {
  house_id: number;
  house_name: string;
  present_count: number;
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

  const summaryQuery = useQuery({
    queryKey: ["attendance", "summary", eventId],
    enabled: eventId !== null,
    queryFn: async () => {
      const { data } = await client.GET("/v1/events/{event}/attendance/summary", {
        params: { path: { event: eventId! } },
      });
      const body = data as unknown as { data?: HouseSummary[] };
      return body?.data ?? [];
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
                      <td className="px-3 py-2">{s.house_name}</td>
                      <td className="px-3 py-2">{s.present_count}</td>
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
