import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw, ScrollText } from "lucide-react";
import { client } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import { ExportButton } from "@/components/ui/ExportButton";
import { HouseMark } from "@/components/ui/HouseMark";
import { HouseRibbon } from "@/components/ui/HouseRibbon";
import { IconButton } from "@/components/ui/IconButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatValue } from "@/components/ui/StatValue";
import { Surface } from "@/components/ui/Surface";
import { Table, TableShell, Td, Th, Tr } from "@/components/ui/Table";
import { HouseLedgerDialog } from "@/features/points/HouseLedgerDialog";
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
  const [ledgerHouse, setLedgerHouse] = useState<{ id: number; name: string } | null>(null);

  const query = useQuery({
    queryKey: ["rankings"],
    queryFn: async () => {
      const { data, error } = await client.GET("/v1/rankings");
      if (error) throw new Error(error.message ?? "The standings could not be loaded.");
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
        actions={
          <IconButton
            label="Refresh standings"
            icon={RefreshCw}
            busy={query.isFetching}
            onClick={() => query.refetch()}
          />
        }
      />

      <DataState
        query={query}
        empty={(d) => d.length === 0}
        emptyHint="Standings appear once points have been awarded to a house."
        render={(rankings) => {
          const leader = rankings[0];
          const maxPoints = Math.max(1, ...rankings.map((row) => row.total_points));
          const totalPoints = rankings.reduce((sum, row) => sum + row.total_points, 0);
          const leaderBrand = leader ? houseBrand(leader.name) : null;

          return (
            <div className="space-y-5">
              {leader && (
                <div
                  className={cn(
                    "relative isolate flex flex-wrap items-end justify-between gap-4 overflow-hidden rounded-panel border px-5 py-4 shadow-elev-1",
                    leaderBrand
                      ? `${leaderBrand.lineClass} ${leaderBrand.washClass}`
                      : "border-border bg-card",
                  )}
                >
                  <HouseRibbon className="absolute inset-x-0 top-0" />
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-subtle">
                      Currently leading
                    </p>
                    <p className="mt-1.5 text-[1.9rem] font-medium leading-none tracking-[-0.03em]">
                      {leader.name}
                    </p>
                  </div>
                  <div className="text-right">
                    <StatValue
                      value={leader.total_points}
                      className="text-[2.1rem] font-medium tracking-[-0.03em]"
                    />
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
                      <Th className="text-right">
                        <span className="sr-only">Ledger</span>
                      </Th>
                    </tr>
                  </thead>
                  <tbody>
                    {rankings.map((row) => {
                      const brand = houseBrand(row.name);
                      const share = Math.round((row.total_points / maxPoints) * 100);

                      return (
                        <Tr key={row.house_id} className={cn(row.rank === 1 && brand?.washClass)}>
                          <Td>
                            <span
                              className={cn(
                                "inline-flex h-8 w-8 items-center justify-center rounded-full font-mono text-sm font-medium",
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
                                <HouseMark slug={brand.slug} className="h-11 w-11" />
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
                              className="text-[1.15rem] font-medium tracking-[-0.02em]"
                            />
                          </Td>
                          <Td className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setLedgerHouse({ id: row.house_id, name: row.name })}
                            >
                              <ScrollText className="h-3.5 w-3.5" aria-hidden="true" />
                              Ledger
                            </Button>
                          </Td>
                        </Tr>
                      );
                    })}
                  </tbody>
                </Table>
              </TableShell>

              <Surface
                tone="sunken"
                padding="sm"
                className="flex flex-wrap items-center justify-between gap-3"
              >
                <p className="text-sm text-muted-foreground">
                  Total points awarded across all houses
                </p>
                <StatValue value={totalPoints} className="text-xl font-medium tracking-[-0.02em]" />
              </Surface>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                  {rankings.length} {rankings.length === 1 ? "house" : "houses"} ranked
                </p>
                <ExportButton
                  filename="house-standings-page.csv"
                  label="Export"
                  rows={rankings}
                  columns={[
                    { header: "Rank", value: (row) => row.rank },
                    { header: "House", value: (row) => row.name },
                    { header: "Total points", value: (row) => row.total_points },
                  ]}
                />
              </div>
            </div>
          );
        }}
      />

      {ledgerHouse && (
        <HouseLedgerDialog
          houseId={ledgerHouse.id}
          houseName={ledgerHouse.name}
          onClose={() => setLedgerHouse(null)}
        />
      )}
    </div>
  );
}
