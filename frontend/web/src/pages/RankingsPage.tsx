import { useQuery } from "@tanstack/react-query";
import { client } from "@/api/client";
import { DataState } from "@/components/ui/DataState";
import { HouseMark } from "@/components/ui/HouseMark";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatValue } from "@/components/ui/StatValue";
import { Surface } from "@/components/ui/Surface";
import { Table, TableShell, Td, Th, Tr } from "@/components/ui/Table";
import { houseBrand } from "@/lib/branding";
import { cn } from "@/lib/utils";

interface RankingRow {
  rank: number;
  house_id: number;
  // RankingController emits `name` (not house_name).
  name: string;
  total_points: number;
}

export function RankingsPage() {
  const query = useQuery({
    queryKey: ["rankings"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/rankings");
      const body = data as unknown as { data?: RankingRow[] };
      return body?.data ?? [];
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Standings"
        title="House Rankings"
        description="Season standings calculated from awarded points. Rank, house and total points are read directly from the standings endpoint."
      />

      <DataState
        query={query}
        empty={(d) => d.length === 0}
        emptyHint="Standings appear once points have been awarded to a house."
        render={(rankings) => {
          const leader = rankings[0];
          const maxPoints = Math.max(1, ...rankings.map((row) => row.total_points));
          const totalPoints = rankings.reduce((sum, row) => sum + row.total_points, 0);

          return (
            <div className="space-y-5">
              {leader && (
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-subtle">
                      Currently leading
                    </p>
                    <p className="mt-1 text-2xl font-semibold tracking-tight">{leader.name}</p>
                  </div>
                  <div className="text-right">
                    <StatValue value={leader.total_points} className="text-3xl font-semibold" />
                    <p className="text-xs text-muted-foreground">points</p>
                  </div>
                </div>
              )}

              <TableShell>
                <Table>
                  <caption className="sr-only">
                    House standings ranked by total points, highest first.
                  </caption>
                  <thead>
                    <tr>
                      <Th className="w-16">Rank</Th>
                      <Th>House</Th>
                      <Th className="text-right">Total points</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {rankings.map((row) => {
                      const brand = houseBrand(row.name);
                      const share = Math.round((row.total_points / maxPoints) * 100);

                      return (
                        <Tr key={row.house_id} className={cn(row.rank === 1 && "bg-primary/[0.04]")}>
                          <Td>
                            <span
                              className={cn(
                                "inline-flex h-8 w-8 items-center justify-center rounded-full font-mono text-sm font-semibold",
                                row.rank === 1
                                  ? "bg-cisc-yellow text-ink-deep"
                                  : "bg-surface-2 text-foreground",
                              )}
                            >
                              {row.rank}
                            </span>
                          </Td>
                          <Td>
                            <div className="flex items-center gap-3">
                              {brand ? (
                                <HouseMark slug={brand.slug} className="h-10 w-10 shrink-0 text-sm" />
                              ) : (
                                <span
                                  aria-hidden="true"
                                  className="h-10 w-10 shrink-0 rounded-xl bg-primary"
                                />
                              )}
                              <div className="min-w-0">
                                <p className="font-medium">{row.name}</p>
                                <div
                                  aria-hidden="true"
                                  className="mt-1.5 h-1.5 w-32 overflow-hidden rounded-full bg-surface-3 sm:w-48"
                                >
                                  <span
                                    className="block h-full rounded-full"
                                    style={{
                                      width: `${share}%`,
                                      backgroundColor: brand?.colorVar ?? "var(--primary)",
                                    }}
                                  />
                                </div>
                              </div>
                            </div>
                          </Td>
                          <Td className="text-right">
                            <StatValue
                              value={row.total_points}
                              className="text-lg font-semibold"
                            />
                          </Td>
                        </Tr>
                      );
                    })}
                  </tbody>
                </Table>
              </TableShell>

              <Surface tone="sunken" padding="sm" className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  Total points awarded across all houses
                </p>
                <StatValue value={totalPoints} className="text-xl font-semibold" />
              </Surface>
            </div>
          );
        }}
      />
    </div>
  );
}
