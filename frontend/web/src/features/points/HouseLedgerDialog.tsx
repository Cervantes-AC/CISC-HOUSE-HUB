import { useQuery } from "@tanstack/react-query";
import { client } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import { Dialog } from "@/components/ui/Dialog";
import { StatValue } from "@/components/ui/StatValue";
import { formatDate, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * One house's point ledger, read from GET /v1/houses/{house}/points.
 *
 * Voided awards stay in the list on purpose (constraints.md §4.6): a total is
 * only explainable if the rows behind it, including the reversals, are visible.
 */
interface LedgerRow {
  id: number;
  points: number;
  remarks: string | null;
  awarded_at: string | null;
  voided_at: string | null;
  void_reason: string | null;
  event?: { id: number; title: string } | null;
  rule?: { id: number; name: string } | null;
}

interface LedgerPayload {
  data: LedgerRow[];
  meta: { current_page: number; last_page: number; total: number };
  house: { house_id: number; name: string; total_points: number; rank: number } | null;
}

const EMPTY: LedgerPayload = {
  data: [],
  meta: { current_page: 1, last_page: 1, total: 0 },
  house: null,
};

interface HouseLedgerDialogProps {
  houseId: number;
  houseName: string;
  onClose: () => void;
}

export function HouseLedgerDialog({ houseId, houseName, onClose }: HouseLedgerDialogProps) {
  const query = useQuery({
    queryKey: ["points", "house", houseId],
    queryFn: async () => {
      const { data, error } = await client.GET("/v1/houses/{house}/points", {
        params: { path: { house: houseId }, query: { per_page: 25 } as never },
      });
      if (error) throw new Error(error.message ?? "The house ledger could not be loaded.");

      return (data as unknown as LedgerPayload) ?? EMPTY;
    },
  });

  return (
    <Dialog
      open
      onClose={onClose}
      title={`${houseName} ledger`}
      description="Every award that built this house's standing. A voided row stays listed so the total can be traced."
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <DataState
        query={query}
        empty={(payload) => payload.data.length === 0}
        emptyHint="No points have been awarded to this house yet."
        onRetry={() => query.refetch()}
        render={(payload) => (
          <div className="space-y-4">
            {payload.house && (
              <div className="flex flex-wrap items-end justify-between gap-3 rounded-panel border border-border bg-surface-2 px-4 py-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                    Standing
                  </p>
                  <p className="mt-1 text-lg font-medium leading-none tracking-[-0.02em]">
                    Rank {payload.house.rank}
                  </p>
                </div>
                <div className="text-right">
                  <StatValue
                    value={payload.house.total_points}
                    className="text-[1.5rem] font-medium tracking-[-0.03em]"
                  />
                  <p className="text-xs text-muted-foreground">total points</p>
                </div>
              </div>
            )}

            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
              {payload.meta.total} {payload.meta.total === 1 ? "entry" : "entries"}
              {payload.meta.last_page > 1 && " · newest 25 shown"}
            </p>

            <ul className="divide-y divide-border rounded-panel border border-border">
              {payload.data.map((row) => {
                const voided = row.voided_at !== null;
                const source = row.event?.title ?? row.rule?.name ?? null;

                return (
                  <li key={row.id} className="flex items-start justify-between gap-3 px-3 py-2.5">
                    <div className="min-w-0">
                      <p
                        className={cn(
                          "text-sm font-medium",
                          voided && "text-muted-foreground line-through",
                        )}
                      >
                        {row.remarks || source || "Point award"}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {row.awarded_at
                          ? `${formatDate(row.awarded_at)} · ${formatTime(row.awarded_at)}`
                          : "Time not recorded"}
                        {row.event?.title && row.remarks && ` · ${row.event.title}`}
                      </p>
                      {voided && (
                        <p className="mt-1 text-xs text-destructive">
                          Voided{row.void_reason ? `: ${row.void_reason}` : ""}
                        </p>
                      )}
                    </div>
                    <span
                      className={cn(
                        "tabular shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium",
                        voided
                          ? "border-border bg-surface-2 text-muted-foreground line-through"
                          : row.points >= 0
                            ? "border-primary/30 bg-primary/10 text-primary"
                            : "border-destructive/35 bg-destructive/10 text-destructive",
                      )}
                    >
                      {row.points > 0 ? `+${row.points}` : row.points}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      />
    </Dialog>
  );
}
