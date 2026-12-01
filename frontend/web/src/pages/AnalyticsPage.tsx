import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { client } from "@/api/client";
import { DataState } from "@/components/ui/DataState";
import { HouseBadge } from "@/components/ui/HouseBadge";
import { PageHeader } from "@/components/ui/PageHeader";
import { Segmented } from "@/components/ui/Segmented";
import { Surface } from "@/components/ui/Surface";
import { AiSummaryPanel } from "@/features/reports/AiSummaryPanel";
import { houseBrand } from "@/lib/branding";
import { formatDate } from "@/lib/format";

interface Analytics {
  totals: {
    members: number;
    events: number;
    check_ins: number;
    points: number;
    check_in_attempts: number;
    rejected_attempts: number;
  };
  houses: {
    house_id: number;
    name: string;
    members: number;
    check_ins: number;
    active_members: number;
    participation_pct: number | null;
    points: number;
  }[];
  weekly_check_ins: { week: string; check_ins: number }[];
  top_events: { event_id: number; title: string; check_ins: number }[];
  methods: Record<string, number>;
  rejections: { reason: string; count: number }[];
}

const PERIODS = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "365", label: "1 year" },
] as const;

const METHOD_LABEL: Record<string, string> = { qr_geofence: "QR with location", manual: "Recorded by hand" };

/** A bar whose length is `value` out of `max`; the figure is always printed beside it. */
function Bar({ value, max, color }: { value: number; max: number; color?: string }) {
  const width = max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;

  return (
    <div className="h-2.5 w-full rounded-full bg-surface-3" aria-hidden="true">
      <div className="h-full rounded-full" style={{ width: `${value > 0 ? width : 0}%`, backgroundColor: color ?? "var(--primary)" }} />
    </div>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Surface padding="sm" className="space-y-1">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </Surface>
  );
}

/** Administrator analytics: how the houses compare over a chosen period. */
export function AnalyticsPage() {
  const [days, setDays] = useState("30");

  const query = useQuery({
    queryKey: ["analytics", days],
    queryFn: async (): Promise<Analytics> => {
      const { data, error } = await client.GET("/v1/analytics", { params: { query: { days: Number(days) } as never } });
      if (error) throw new Error((error as { message?: string }).message ?? "Analytics could not be loaded.");
      const body = data as unknown as { data?: Analytics } | undefined;
      if (!body?.data) throw new Error("Analytics could not be loaded.");
      return body.data;
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="How the houses compare: turnout, points and check-in problems."
        actions={
          <Segmented
            label="Period"
            options={PERIODS}
            value={days as (typeof PERIODS)[number]["value"]}
            onChange={setDays}
          />
        }
      />

      <DataState
        query={query}
        empty={(d) => d.totals.check_ins === 0 && d.totals.points === 0 && d.totals.events === 0}
        emptyHint="Nothing was recorded in this period. Try a longer one."
        onRetry={() => void query.refetch()}
        render={(d) => {
          const maxCheckIns = Math.max(0, ...d.houses.map((h) => h.check_ins));
          const maxPoints = Math.max(0, ...d.houses.map((h) => Math.abs(h.points)));
          const maxWeek = Math.max(0, ...d.weekly_check_ins.map((w) => w.check_ins));
          const rejectedPct =
            d.totals.check_in_attempts > 0
              ? `${((d.totals.rejected_attempts / d.totals.check_in_attempts) * 100).toFixed(1)}%`
              : "none";

          return (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                <Tile label="Active members" value={d.totals.members.toLocaleString()} />
                <Tile label="Events" value={d.totals.events.toLocaleString()} />
                <Tile label="Check-ins" value={d.totals.check_ins.toLocaleString()} />
                <Tile label="Points awarded" value={d.totals.points.toLocaleString()} />
                <Tile
                  label="Rejected check-ins"
                  value={rejectedPct}
                  hint={`${d.totals.rejected_attempts} of ${d.totals.check_in_attempts} attempts`}
                />
              </div>

              <Surface padding="md" className="space-y-4">
                <h2 className="text-base font-semibold">House comparison</h2>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[34rem] text-sm">
                    <caption className="sr-only">Members, check-ins, participation and points for each house</caption>
                    <thead>
                      <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th scope="col" className="py-2 pr-4 font-semibold">House</th>
                        <th scope="col" className="py-2 pr-4 font-semibold">Members</th>
                        <th scope="col" className="w-1/4 py-2 pr-4 font-semibold">Check-ins</th>
                        <th scope="col" className="py-2 pr-4 font-semibold">Took part</th>
                        <th scope="col" className="w-1/4 py-2 font-semibold">Points</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.houses.map((h) => {
                        const color = houseBrand(h.name)?.colorVar;
                        return (
                          <tr key={h.house_id} className="border-t border-border align-middle">
                            <th scope="row" className="py-3 pr-4 text-left font-normal">
                              <HouseBadge name={h.name} />
                            </th>
                            <td className="py-3 pr-4 tabular-nums">{h.members}</td>
                            <td className="py-3 pr-4">
                              <div className="space-y-1">
                                <span className="tabular-nums">{h.check_ins}</span>
                                <Bar value={h.check_ins} max={maxCheckIns} color={color} />
                              </div>
                            </td>
                            <td className="py-3 pr-4 tabular-nums">
                              {h.participation_pct === null ? "No members" : `${h.participation_pct}%`}
                            </td>
                            <td className="py-3">
                              <div className="space-y-1">
                                <span className="tabular-nums">{h.points}</span>
                                <Bar value={Math.abs(h.points)} max={maxPoints} color={color} />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-muted-foreground">
                  "Took part" is the share of a house's active members who checked in at least once in this period.
                </p>
              </Surface>

              <div className="grid gap-4 lg:grid-cols-2">
                <Surface padding="md" className="space-y-3">
                  <h2 className="text-base font-semibold">Check-ins per week</h2>
                  {d.weekly_check_ins.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No check-ins in this period.</p>
                  ) : (
                    <ul className="space-y-2">
                      {d.weekly_check_ins.map((w) => (
                        <li key={w.week} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-3 text-sm">
                          <span className="text-muted-foreground">Week of {formatDate(w.week)}</span>
                          <Bar value={w.check_ins} max={maxWeek} />
                          <span className="text-right tabular-nums">{w.check_ins}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Surface>

                <Surface padding="md" className="space-y-3">
                  <h2 className="text-base font-semibold">Best attended events</h2>
                  {d.top_events.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No check-ins in this period.</p>
                  ) : (
                    <ol className="space-y-2 text-sm">
                      {d.top_events.map((e, i) => (
                        <li key={e.event_id} className="flex items-baseline justify-between gap-3">
                          <span>
                            {i + 1}. {e.title}
                          </span>
                          <span className="tabular-nums text-muted-foreground">{e.check_ins} check-ins</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </Surface>

                <Surface padding="md" className="space-y-3">
                  <h2 className="text-base font-semibold">How students checked in</h2>
                  {Object.keys(d.methods).length === 0 ? (
                    <p className="text-sm text-muted-foreground">No check-ins in this period.</p>
                  ) : (
                    <ul className="space-y-1 text-sm">
                      {Object.entries(d.methods).map(([m, n]) => (
                        <li key={m} className="flex justify-between">
                          <span>{METHOD_LABEL[m] ?? m}</span>
                          <span className="tabular-nums">{n}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Surface>

                <Surface padding="md" className="space-y-3">
                  <h2 className="text-base font-semibold">Why check-ins were rejected</h2>
                  {d.rejections.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No rejected check-ins in this period.</p>
                  ) : (
                    <ul className="space-y-1 text-sm">
                      {d.rejections.map((r) => (
                        <li key={r.reason} className="flex justify-between">
                          <span>{r.reason.replace(/_/g, " ")}</span>
                          <span className="tabular-nums">{r.count}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Surface>
              </div>
            </>
          );
        }}
      />

      <AiSummaryPanel kind="analytics" days={days} />
    </div>
  );
}
