import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { client } from "@/api/client";
import { DataState } from "@/components/ui/DataState";
import { HouseBadge } from "@/components/ui/HouseBadge";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatValue } from "@/components/ui/StatValue";
import { Surface } from "@/components/ui/Surface";
import { Table, TableShell, Td, Th, Tr } from "@/components/ui/Table";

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

  const selectedEvent = eventsQuery.data?.find((event) => event.id === eventId);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Records"
        title="Attendance"
        description="Per-house check-in totals for a completed event. Choose an event to load its recorded attendance."
      />

      <Surface tone="sunken" padding="sm" className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1 space-y-1.5">
          <label htmlFor="attendance-event" className="block text-sm font-medium">
            Event
          </label>
          <DataState
            query={eventsQuery}
            empty={(events) => events.length === 0}
            emptyHint="Attendance summaries become available once an event is completed."
            skeleton={<Skeleton className="h-10 w-full" />}
            render={(events) => (
              <select
                id="attendance-event"
                value={eventId ?? ""}
                onChange={(e) => setEventId(e.target.value ? Number(e.target.value) : null)}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm focus-visible:border-ring"
              >
                <option value="">Select a completed event…</option>
                {events.map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.title}
                  </option>
                ))}
              </select>
            )}
          />
        </div>
      </Surface>

      {eventId !== null && (
        <DataState
          query={summaryQuery}
          empty={(rows) => rows.length === 0}
          emptyHint="No attendance was recorded for this event."
          render={(summaries) => {
            const totalPresent = summaries.reduce((sum, row) => sum + row.present, 0);
            const maxPresent = Math.max(1, ...summaries.map((row) => row.present));

            return (
              <div className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-subtle">
                      Recorded for
                    </p>
                    <p className="mt-1 text-lg font-semibold tracking-tight">
                      {selectedEvent?.title ?? "Selected event"}
                    </p>
                  </div>
                  <div className="text-right">
                    <StatValue value={totalPresent} className="text-3xl font-semibold" />
                    <p className="text-xs text-muted-foreground">total present</p>
                  </div>
                </div>

                <TableShell>
                  <Table>
                    <caption className="sr-only">
                      Number of attendees present per house for the selected event.
                    </caption>
                    <thead>
                      <tr>
                        <Th>House</Th>
                        <Th className="text-right">Present</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {summaries.map((summary) => {
                        const name =
                          housesQuery.data?.find((house) => house.house_id === summary.house_id)?.name ??
                          `House #${summary.house_id}`;
                        const share = Math.round((summary.present / maxPresent) * 100);

                        return (
                          <Tr key={summary.house_id}>
                            <Td>
                              <div className="flex items-center gap-3">
                                <HouseBadge name={name} />
                                <span
                                  aria-hidden="true"
                                  className="hidden h-1.5 w-32 overflow-hidden rounded-full bg-surface-3 sm:block"
                                >
                                  <span
                                    className="block h-full rounded-full bg-primary"
                                    style={{ width: `${share}%` }}
                                  />
                                </span>
                              </div>
                            </Td>
                            <Td className="text-right">
                              <span className="tabular font-medium">{summary.present}</span>
                            </Td>
                          </Tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </TableShell>
              </div>
            );
          }}
        />
      )}
    </div>
  );
}
