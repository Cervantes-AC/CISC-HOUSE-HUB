import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { client } from "@/api/client";
import { DataState } from "@/components/ui/DataState";
import { HouseBadge } from "@/components/ui/HouseBadge";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatValue } from "@/components/ui/StatValue";
import { Surface } from "@/components/ui/Surface";
import { Table, TableShell, Td, Th, Tr } from "@/components/ui/Table";
import { formatDate, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Backend report envelopes (ReportController):
 * - GET /v1/reports/membership → { data: StudentResource[] (roster),
 *   meta: { …pagination, houses: [{house_id, name, members}],
 *           by_course_year: [...] } }
 * - GET /v1/reports/attendance → { data: { summary: {events, records},
 *   per_house: [{house_id, name, records}],
 *   events: [{event_id, title, starts_at, records, distinct_students,
 *             houses: [{house_id, name, present, expected_members,
 *                       attendance_rate_pct}]}] } }
 */
interface HouseMemberRow {
  house_id: number;
  name: string;
  members: number;
}

interface MembershipResult {
  houses: HouseMemberRow[];
  total: number;
}

interface PerHouseRow {
  house_id: number;
  name: string;
  records: number;
}

interface EventHouseRow {
  house_id: number;
  name: string;
  present: number;
  expected_members: number;
  attendance_rate_pct: number | null;
}

interface EventBreakdownRow {
  event_id: number;
  title: string;
  starts_at: string;
  records: number;
  distinct_students: number;
  houses: EventHouseRow[];
}

interface AttendanceResult {
  summary: { events: number; records: number };
  per_house: PerHouseRow[];
  events: EventBreakdownRow[];
}

type Tab = "membership" | "attendance";

const TABS: Tab[] = ["membership", "attendance"];

const THIS_YEAR = new Date().getFullYear();
const DATE_INPUT_CLASS =
  "h-9 rounded-lg border border-input bg-card px-2 text-sm focus-visible:border-ring";

export function ReportsPage() {
  const [tab, setTab] = useState<Tab>("membership");
  const [dateFrom, setDateFrom] = useState(`${THIS_YEAR}-01-01`);
  const [dateTo, setDateTo] = useState(`${THIS_YEAR}-12-31`);

  const membershipQuery = useQuery({
    queryKey: ["reports", "membership", dateFrom, dateTo],
    enabled: tab === "membership",
    queryFn: async () => {
      // Scramble missed conditional `sometimes` fields in MembershipReportRequest.
      const { data } = await client.GET("/v1/reports/membership", {
        params: { query: { date_from: dateFrom, date_to: dateTo } as never },
      });
      const body = data as unknown as
        | { data?: unknown[]; meta?: { total?: number; houses?: HouseMemberRow[] } }
        | undefined;
      return {
        houses: body?.meta?.houses ?? [],
        total: body?.meta?.total ?? 0,
      } satisfies MembershipResult;
    },
  });

  const attendanceQuery = useQuery({
    queryKey: ["reports", "attendance", dateFrom, dateTo],
    enabled: tab === "attendance",
    queryFn: async () => {
      // Backend expects `from`/`to` for attendance report.
      const { data } = await client.GET("/v1/reports/attendance", {
        params: { query: { from: dateFrom, to: dateTo } },
      });
      const body = data as unknown as { data?: AttendanceResult } | undefined;
      return (
        body?.data ?? {
          summary: { events: 0, records: 0 },
          per_house: [],
          events: [],
        }
      );
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Reports"
        description="Membership and attendance summaries for the selected date range. Figures are aggregated by the reports API, not recalculated in the browser."
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Report type"
          className="inline-flex w-fit rounded-full border border-border bg-card p-1"
        >
          {TABS.map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              id={`report-tab-${value}`}
              aria-controls={`report-panel-${value}`}
              aria-selected={tab === value}
              onClick={() => setTab(value)}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-medium capitalize transition-colors duration-200 ease-quint",
                tab === value
                  ? "bg-primary text-primary-foreground shadow-elev-1"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {value}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Date range filter">
          <label htmlFor="report-from" className="text-sm text-muted-foreground">
            From
          </label>
          <input
            id="report-from"
            type="date"
            value={dateFrom}
            max={dateTo}
            onChange={(e) => setDateFrom(e.target.value)}
            className={DATE_INPUT_CLASS}
          />
          <label htmlFor="report-to" className="text-sm text-muted-foreground">
            To
          </label>
          <input
            id="report-to"
            type="date"
            value={dateTo}
            min={dateFrom}
            onChange={(e) => setDateTo(e.target.value)}
            className={DATE_INPUT_CLASS}
          />
        </div>
      </div>

      {tab === "membership" && (
        <div
          role="tabpanel"
          id="report-panel-membership"
          aria-labelledby="report-tab-membership"
          className="space-y-4"
        >
          <DataState
            query={membershipQuery}
            empty={(d) => d.houses.length === 0}
            emptyHint="No membership records fall inside this date range."
            render={(result) => {
              const maxMembers = Math.max(1, ...result.houses.map((row) => row.members));

              return (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-subtle">
                      Active membership
                    </p>
                    <div className="text-right">
                      <StatValue value={result.total} className="text-3xl font-semibold" />
                      <p className="text-xs text-muted-foreground">active members</p>
                    </div>
                  </div>

                  <TableShell>
                    <Table>
                      <caption className="sr-only">
                        Active members per house for the selected date range.
                      </caption>
                      <thead>
                        <tr>
                          <Th>House</Th>
                          <Th className="text-right">Members</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.houses.map((row) => (
                          <Tr key={row.house_id}>
                            <Td>
                              <div className="flex items-center gap-3">
                                <HouseBadge name={row.name} />
                                <span
                                  aria-hidden="true"
                                  className="hidden h-1.5 w-32 overflow-hidden rounded-full bg-surface-3 sm:block"
                                >
                                  <span
                                    className="block h-full rounded-full bg-primary"
                                    style={{ width: `${Math.round((row.members / maxMembers) * 100)}%` }}
                                  />
                                </span>
                              </div>
                            </Td>
                            <Td className="tabular text-right font-medium">{row.members}</Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  </TableShell>
                </>
              );
            }}
          />
        </div>
      )}

      {tab === "attendance" && (
        <div
          role="tabpanel"
          id="report-panel-attendance"
          aria-labelledby="report-tab-attendance"
          className="space-y-5"
        >
          <DataState
            query={attendanceQuery}
            empty={(d) => d.per_house.length === 0}
            emptyHint="No attendance was recorded inside this date range."
            render={(report) => {
              const maxCheckIns = Math.max(1, ...report.per_house.map((row) => row.records));

              return (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Surface tone="sunken" padding="sm">
                      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-subtle">
                        Events
                      </p>
                      <StatValue
                        value={report.summary.events}
                        className="mt-1 block text-2xl font-semibold"
                      />
                    </Surface>
                    <Surface tone="sunken" padding="sm">
                      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-subtle">
                        Check-ins
                      </p>
                      <StatValue
                        value={report.summary.records}
                        className="mt-1 block text-2xl font-semibold"
                      />
                    </Surface>
                  </div>

                  <TableShell>
                    <Table>
                      <caption className="sr-only">
                        Total attendance check-ins per house for the selected date range.
                      </caption>
                      <thead>
                        <tr>
                          <Th>House</Th>
                          <Th className="text-right">Check-ins</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.per_house.map((row) => (
                          <Tr key={row.house_id}>
                            <Td>
                              <div className="flex items-center gap-3">
                                <HouseBadge name={row.name} />
                                <span
                                  aria-hidden="true"
                                  className="hidden h-1.5 w-32 overflow-hidden rounded-full bg-surface-3 sm:block"
                                >
                                  <span
                                    className="block h-full rounded-full bg-primary"
                                    style={{ width: `${Math.round((row.records / maxCheckIns) * 100)}%` }}
                                  />
                                </span>
                              </div>
                            </Td>
                            <Td className="tabular text-right font-medium">{row.records}</Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  </TableShell>

                  <div className="space-y-5">
                    {report.events.map((event) => (
                      <Surface key={event.event_id} padding="sm" className="space-y-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h2 className="text-sm font-semibold tracking-tight">{event.title}</h2>
                          <p className="text-xs text-muted-foreground">
                            {formatDate(event.starts_at)} · {formatTime(event.starts_at)} ·{" "}
                            <span className="tabular">{event.records}</span> records
                          </p>
                        </div>

                        <TableShell className="shadow-none">
                          <Table>
                            <caption className="sr-only">
                              Attendance rate per house for {event.title}.
                            </caption>
                            <thead>
                              <tr>
                                <Th>House</Th>
                                <Th className="text-right">Present</Th>
                                <Th className="text-right">Expected</Th>
                                <Th className="text-right">Rate</Th>
                              </tr>
                            </thead>
                            <tbody>
                              {event.houses.map((house) => (
                                <Tr key={house.house_id}>
                                  <Td>
                                    <div className="flex items-center gap-3">
                                      <HouseBadge name={house.name} />
                                      <span
                                        aria-hidden="true"
                                        className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-surface-3 sm:block"
                                      >
                                        <span
                                          className="block h-full rounded-full bg-primary"
                                          style={{
                                            width: `${Math.min(100, Math.max(0, house.attendance_rate_pct ?? 0))}%`,
                                          }}
                                        />
                                      </span>
                                    </div>
                                  </Td>
                                  <Td className="tabular text-right">{house.present}</Td>
                                  <Td className="tabular text-right">{house.expected_members}</Td>
                                  <Td className="tabular text-right font-medium">
                                    {house.attendance_rate_pct !== null
                                      ? `${house.attendance_rate_pct}%`
                                      : "—"}
                                  </Td>
                                </Tr>
                              ))}
                            </tbody>
                          </Table>
                        </TableShell>
                      </Surface>
                    ))}
                  </div>
                </>
              );
            }}
          />
        </div>
      )}
    </div>
  );
}
