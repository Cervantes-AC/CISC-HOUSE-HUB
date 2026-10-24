import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { client } from "@/api/client";
import { DataState } from "@/components/ui/DataState";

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

const THIS_YEAR = new Date().getFullYear();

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
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Reports</h1>

      <div className="flex gap-2" role="tablist" aria-label="Report type">
        {(["membership", "attendance"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            role="tab"
            aria-selected={tab === t}
            className={`rounded-full border px-4 py-1.5 text-sm capitalize transition-colors ${
              tab === t ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-accent"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm" role="group" aria-label="Date range filter">
        <label htmlFor="report-from" className="text-muted-foreground">From:</label>
        <input id="report-from" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="rounded-md border border-input bg-background px-2 py-1" />
        <label htmlFor="report-to" className="text-muted-foreground">To:</label>
        <input id="report-to" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="rounded-md border border-input bg-background px-2 py-1" />
      </div>

      {tab === "membership" && (
        <DataState
          query={membershipQuery}
          empty={(d) => d.houses.length === 0}
          render={(result) => (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">{result.total} active members</p>
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left">
                    <tr><th className="px-3 py-2 font-medium">House</th><th className="px-3 py-2 font-medium">Members</th></tr>
                  </thead>
                  <tbody>
                    {result.houses.map((row) => (
                      <tr key={row.house_id} className="border-t border-border">
                        <td className="px-3 py-2">{row.name}</td>
                        <td className="px-3 py-2">{row.members}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        />
      )}

      {tab === "attendance" && (
        <DataState
          query={attendanceQuery}
          empty={(d) => d.per_house.length === 0}
          render={(report) => (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {report.summary.events} events · {report.summary.records} check-ins
              </p>

              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left">
                    <tr><th className="px-3 py-2 font-medium">House</th><th className="px-3 py-2 font-medium">Check-ins</th></tr>
                  </thead>
                  <tbody>
                    {report.per_house.map((row) => (
                      <tr key={row.house_id} className="border-t border-border">
                        <td className="px-3 py-2">{row.name}</td>
                        <td className="px-3 py-2">{row.records}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {report.events.map((evt) => (
                <section key={evt.event_id} className="space-y-2">
                  <h3 className="text-sm font-medium">
                    {evt.title}{" "}
                    <span className="text-xs text-muted-foreground">
                      ({new Date(evt.starts_at).toLocaleString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" })})
                    </span>
                  </h3>
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50 text-left">
                        <tr>
                          <th className="px-3 py-2 font-medium">House</th>
                          <th className="px-3 py-2 font-medium">Present</th>
                          <th className="px-3 py-2 font-medium">Expected</th>
                          <th className="px-3 py-2 font-medium">Rate</th>
                        </tr>
                      </thead>
                      <tbody>
                        {evt.houses.map((h) => (
                          <tr key={h.house_id} className="border-t border-border">
                            <td className="px-3 py-2">{h.name}</td>
                            <td className="px-3 py-2">{h.present}</td>
                            <td className="px-3 py-2">{h.expected_members}</td>
                            <td className="px-3 py-2">{h.attendance_rate_pct !== null ? `${h.attendance_rate_pct}%` : "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
            </div>
          )}
        />
      )}
    </div>
  );
}
