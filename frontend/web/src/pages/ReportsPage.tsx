import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { client } from "@/api/client";
import { DataState } from "@/components/ui/DataState";

interface MembershipRow {
  house_id: number;
  house_name: string;
  total_members: number;
}

interface AttendanceRow {
  house_id: number;
  house_name: string;
  events_attended: number;
  total_possible: number;
  attendance_rate: number;
}

type Tab = "membership" | "attendance";

export function ReportsPage() {
  const [tab, setTab] = useState<Tab>("membership");
  const [dateFrom, setDateFrom] = useState("2025-01-01");
  const [dateTo, setDateTo] = useState("2025-12-31");

  const membershipQuery = useQuery({
    queryKey: ["reports", "membership", dateFrom, dateTo],
    enabled: tab === "membership",
    queryFn: async () => {
      // Scramble missed conditional `sometimes` fields in MembershipReportRequest.
      const { data } = await client.GET("/v1/reports/membership", {
        params: { query: { date_from: dateFrom, date_to: dateTo } as never },
      });
      const body = data as unknown as { data?: MembershipRow[] };
      return body?.data ?? [];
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
      const body = data as unknown as { data?: AttendanceRow[] };
      return body?.data ?? [];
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
          empty={(d) => d.length === 0}
          render={(rows) => (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr><th className="px-3 py-2 font-medium">House</th><th className="px-3 py-2 font-medium">Members</th></tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.house_id} className="border-t border-border">
                      <td className="px-3 py-2">{row.house_name}</td>
                      <td className="px-3 py-2">{row.total_members}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        />
      )}

      {tab === "attendance" && (
        <DataState
          query={attendanceQuery}
          empty={(d) => d.length === 0}
          render={(rows) => (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="px-3 py-2 font-medium">House</th>
                    <th className="px-3 py-2 font-medium">Attended</th>
                    <th className="px-3 py-2 font-medium">Possible</th>
                    <th className="px-3 py-2 font-medium">Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.house_id} className="border-t border-border">
                      <td className="px-3 py-2">{row.house_name}</td>
                      <td className="px-3 py-2">{row.events_attended}</td>
                      <td className="px-3 py-2">{row.total_possible}</td>
                      <td className="px-3 py-2">{row.attendance_rate}%</td>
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
