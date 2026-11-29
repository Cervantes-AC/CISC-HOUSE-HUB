import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, RefreshCw, Trophy, Undo2 } from "lucide-react";
import { client } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { Banner } from "@/components/ui/Banner";
import { DataState } from "@/components/ui/DataState";
import { Dialog } from "@/components/ui/Dialog";
import { ExportButton } from "@/components/ui/ExportButton";
import { Field } from "@/components/ui/Field";
import { FilterBar } from "@/components/ui/FilterBar";
import { HouseBadge } from "@/components/ui/HouseBadge";
import { IconButton } from "@/components/ui/IconButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { Segmented } from "@/components/ui/Segmented";
import { Table, TableShell, Td, Th, Tr } from "@/components/ui/Table";
import { useAuth } from "@/features/auth/AuthContext";
import { formatDate } from "@/lib/format";
import { invalidateAfterWrite } from "@/lib/invalidate";
import { RANGE_OPTIONS, rangeFrom, type RangePreset } from "@/lib/ranges";
import { cn } from "@/lib/utils";

interface HouseOption {
  id: number;
  name: string;
}

interface EventOption {
  id: number;
  title: string;
}

interface PointRule {
  id: number;
  name: string;
  description: string | null;
  points: number;
  is_active: boolean;
}

interface PointAward {
  id: number;
  house_id: number;
  event_id: number | null;
  rule_id: number | null;
  points: number;
  remarks: string;
  awarded_by: number;
  awarded_at: string | null;
  voided_at: string | null;
  void_reason: string | null;
  house?: { id: number; name: string };
  event?: { id: number; title: string } | null;
  rule?: { id: number; name: string } | null;
}

interface ListResult<T> {
  data: T[];
  meta: { current_page: number; last_page: number; total: number };
}

const EMPTY: ListResult<never> = { data: [], meta: { current_page: 1, last_page: 1, total: 0 } };

function errMessage(error: unknown, fallback: string): string {
  const payload = error as { message?: string; errors?: Record<string, string[]> } | undefined;
  const first = payload?.errors ? Object.values(payload.errors).flat()[0] : undefined;
  return first ?? payload?.message ?? fallback;
}

export function PointsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const canAward = isAdmin || user?.role === "house_officer";

  // Mirrors PointAwardPolicy::void; the API enforces it.
  const canVoid = (award: PointAward) =>
    isAdmin ||
    (user?.role === "house_officer" &&
      award.awarded_by === user.id &&
      award.house_id === user.officer_house_id);

  const [tab, setTab] = useState<"awards" | "rules">("awards");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [houseFilter, setHouseFilter] = useState<number | "">("");
  const [voidedFilter, setVoidedFilter] = useState<"" | "1" | "0">("");
  const [range, setRange] = useState<RangePreset>("all");
  const [awardOpen, setAwardOpen] = useState(false);
  const [ruleOpen, setRuleOpen] = useState(false);
  const [voidTarget, setVoidTarget] = useState<PointAward | null>(null);
  const [banner, setBanner] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  const queryClient = useQueryClient();

  const housesQuery = useQuery({
    queryKey: ["houses", "options"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/houses", {
        params: { query: { per_page: 100 } as never },
      });
      return ((data as unknown as ListResult<HouseOption>) ?? EMPTY).data;
    },
  });

  const awardsQuery = useQuery({
    queryKey: ["point-awards", page, perPage, houseFilter, voidedFilter, range],
    queryFn: async () => {
      const query: Record<string, string> = { page: String(page), per_page: String(perPage) };
      if (houseFilter !== "") query.house_id = String(houseFilter);
      if (voidedFilter !== "") query.voided = voidedFilter;
      const from = rangeFrom(range);
      if (from) query.from = from;
      const { data, error } = await client.GET("/v1/point-awards", {
        params: { query: query as never },
      });
      if (error) throw new Error(errMessage(error, "The point ledger could not be loaded."));
      return (data as unknown as ListResult<PointAward>) ?? EMPTY;
    },
  });

  const awardsFiltered = houseFilter !== "" || voidedFilter !== "" || range !== "all";

  function clearAwardsFilters() {
    setHouseFilter("");
    setVoidedFilter("");
    setRange("all");
    setPage(1);
  }

  const rulesQuery = useQuery({
    queryKey: ["point-rules"],
    queryFn: async () => {
      const { data, error } = await client.GET("/v1/point-rules");
      if (error) throw new Error(errMessage(error, "The point rules could not be loaded."));
      return ((data as unknown as ListResult<PointRule>) ?? EMPTY).data;
    },
  });

  const voidMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason: string }) => {
      const { error } = await client.POST("/v1/point-awards/{pointAward}/void", {
        params: { path: { pointAward: id } },
        body: { void_reason: reason },
      });
      if (error) throw new Error(errMessage(error, "The award could not be voided."));
    },
    onSuccess: () => {
      // A void moves the standings, so the dashboard and rankings must refetch;
      // neither report aggregates the ledger, so ["reports"] stays out.
      invalidateAfterWrite(queryClient, ["point-awards", "rankings"]);
      setBanner({
        tone: "ok",
        text: "Award voided; the ledger keeps the original row and its reversal.",
      });
      setVoidTarget(null);
    },
    onError: (err: Error) => setBanner({ tone: "err", text: err.message }),
  });

  const toggleRule = useMutation({
    mutationFn: async ({ id, is_active }: { id: number; is_active: boolean }) => {
      const { error } = await client.PATCH("/v1/point-rules/{pointRule}", {
        params: { path: { pointRule: id } },
        body: { is_active },
      });
      if (error) throw new Error(errMessage(error, "The rule could not be updated."));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["point-rules"] });
      setBanner({ tone: "ok", text: "Rule updated." });
    },
    onError: (err: Error) => setBanner({ tone: "err", text: err.message }),
  });

  const report = (ok: boolean, text: string) => setBanner({ tone: ok ? "ok" : "err", text });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Standings"
        title="Points"
        description="The point ledger and its rules. Awards are corrections-proof: a wrong entry is voided, never edited or deleted, so totals stay explainable."
        actions={
          <>
            <IconButton
              label="Refresh ledger"
              icon={RefreshCw}
              busy={awardsQuery.isFetching}
              onClick={() => awardsQuery.refetch()}
            />
            {canAward && (
              <Button onClick={() => setAwardOpen(true)}>
                <Trophy className="h-4 w-4" aria-hidden="true" />
                Award points
              </Button>
            )}
          </>
        }
      />

      {banner && (
        <Banner tone={banner.tone} onDismiss={() => setBanner(null)}>
          {banner.text}
        </Banner>
      )}

      <div className="flex gap-2" role="tablist" aria-label="Points sections">
        {(["awards", "rules"] as const).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              "rounded-lg border px-4 py-1.5 text-sm font-medium capitalize transition-colors",
              tab === key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-surface-2 text-muted-foreground hover:bg-surface-3 hover:text-foreground",
            )}
          >
            {key}
          </button>
        ))}
      </div>

      {tab === "awards" && (
        <div className="space-y-4">
          <FilterBar
            label="Filter the point ledger"
            onClear={clearAwardsFilters}
            clearDisabled={!awardsFiltered}
          >
            <select
              aria-label="Filter by house"
              value={houseFilter}
              onChange={(e) => {
                setHouseFilter(e.target.value === "" ? "" : Number(e.target.value));
                setPage(1);
              }}
              className="control h-9 w-auto pr-8"
            >
              <option value="">All houses</option>
              {housesQuery.data?.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by void status"
              value={voidedFilter}
              onChange={(e) => {
                setVoidedFilter(e.target.value as "" | "1" | "0");
                setPage(1);
              }}
              className="control h-9 w-auto pr-8"
            >
              <option value="">All entries</option>
              <option value="0">Live only</option>
              <option value="1">Voided only</option>
            </select>

            <Segmented
              label="Filter by date window"
              options={RANGE_OPTIONS}
              value={range}
              onChange={(value) => {
                setRange(value);
                setPage(1);
              }}
            />
          </FilterBar>

          <DataState
            query={awardsQuery}
            empty={(d) => d.data.length === 0}
            emptyHint="No point transactions match these filters."
            render={(result) => {
              // Page-scoped arithmetic only: the API owns the totals, but a
              // reader still wants the net of what is on screen right now.
              const net = result.data
                .filter((award) => award.voided_at === null)
                .reduce((sum, award) => sum + award.points, 0);

              return (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13px] font-semibold text-ink-subtle">
                      {result.meta.total} {result.meta.total === 1 ? "transaction" : "transactions"}
                      {" · "}net on page{" "}
                      <span
                        className={cn("tabular", net < 0 ? "text-destructive" : "text-primary")}
                      >
                        {net > 0 ? `+${net}` : net} pts
                      </span>
                    </p>
                    <ExportButton
                      filename="point-ledger-page.csv"
                      label="Export"
                      rows={result.data}
                      columns={[
                        { header: "Date", value: (a) => a.awarded_at ?? "" },
                        { header: "House", value: (a) => a.house?.name ?? `House #${a.house_id}` },
                        { header: "Points", value: (a) => a.points },
                        { header: "Reason", value: (a) => a.remarks },
                        {
                          header: "Source",
                          value: (a) => a.event?.title ?? a.rule?.name ?? "Manual",
                        },
                        { header: "Voided", value: (a) => (a.voided_at ? "Yes" : "No") },
                        { header: "Void reason", value: (a) => a.void_reason ?? "" },
                      ]}
                    />
                  </div>
                  <TableShell>
                    <Table className="min-w-[760px]">
                      <caption className="sr-only">
                        House point ledger with awards and reversals.
                      </caption>
                      <thead>
                        <tr>
                          <Th>Date</Th>
                          <Th>House</Th>
                          <Th className="text-right">Points</Th>
                          <Th>Reason</Th>
                          <Th>Source</Th>
                          <Th className="text-right">Actions</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.data.map((award) => {
                          const voided = award.voided_at !== null;

                          return (
                            <Tr key={award.id} className={voided ? "bg-surface-2" : undefined}>
                              <Td className="text-xs text-muted-foreground">
                                <span className="whitespace-nowrap">{formatDate(award.awarded_at)}</span>
                              </Td>
                              <Td>
                                <HouseBadge
                                  name={award.house?.name ?? `House #${award.house_id}`}
                                />
                              </Td>
                              <Td
                                className={cn(
                                  "tabular text-right font-semibold",
                                  award.points < 0 ? "text-destructive" : "text-primary",
                                  voided && "line-through",
                                )}
                              >
                                {award.points > 0 ? `+${award.points}` : award.points}
                              </Td>
                              <Td className="text-sm">
                                {award.remarks}
                                {voided && award.void_reason && (
                                  <span className="mt-0.5 block text-xs text-destructive">
                                    Voided: {award.void_reason}
                                  </span>
                                )}
                              </Td>
                              <Td className="text-xs text-muted-foreground">
                                {award.event?.title ?? award.rule?.name ?? "Manual"}
                              </Td>
                              <Td className="text-right">
                                {!voided && canVoid(award) && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setVoidTarget(award)}
                                  >
                                    <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    Void
                                  </Button>
                                )}
                              </Td>
                            </Tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  </TableShell>

                  <Pagination
                    page={page}
                    lastPage={result.meta.last_page}
                    total={result.meta.total}
                    itemLabel="transactions"
                    onPageChange={setPage}
                    perPage={perPage}
                    onPerPageChange={(size) => {
                      setPerPage(size);
                      setPage(1);
                    }}
                  />
                </div>
              );
            }}
          />
        </div>
      )}

      {tab === "rules" && (
        <div className="space-y-4">
          {isAdmin && (
            <Button variant="secondary" onClick={() => setRuleOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New rule
            </Button>
          )}

          <DataState
            query={rulesQuery}
            empty={(rows) => rows.length === 0}
            emptyHint="Point rules are maintained by administrators."
            render={(rows) => (
              <TableShell>
                <Table className="min-w-[620px]">
                  <caption className="sr-only">
                    Point rules with their signed value and active state.
                  </caption>
                  <thead>
                    <tr>
                      <Th>Rule</Th>
                      <Th>Description</Th>
                      <Th className="text-right">Points</Th>
                      <Th>Status</Th>
                      {isAdmin && <Th className="text-right">Actions</Th>}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((rule) => (
                      <Tr key={rule.id}>
                        <Td className="font-medium">{rule.name}</Td>
                        <Td className="text-sm text-muted-foreground">{rule.description ?? "—"}</Td>
                        <Td className="tabular text-right">
                          {rule.points > 0 ? `+${rule.points}` : rule.points}
                        </Td>
                        <Td>
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
                              rule.is_active
                                ? "border-primary/30 bg-primary/10 text-primary"
                                : "border-border bg-surface-2 text-muted-foreground",
                            )}
                          >
                            {rule.is_active ? "Active" : "Retired"}
                          </span>
                        </Td>
                        {isAdmin && (
                          <Td className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={toggleRule.isPending}
                              onClick={() =>
                                toggleRule.mutate({ id: rule.id, is_active: !rule.is_active })
                              }
                            >
                              {rule.is_active ? "Retire" : "Activate"}
                            </Button>
                          </Td>
                        )}
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </TableShell>
            )}
          />
        </div>
      )}

      {awardOpen && (
        <AwardDialog
          houses={housesQuery.data ?? []}
          rules={rulesQuery.data ?? []}
          officerHouseId={user?.role === "house_officer" ? (user.officer_house_id ?? null) : null}
          onClose={() => setAwardOpen(false)}
          onDone={report}
        />
      )}

      {ruleOpen && <RuleDialog onClose={() => setRuleOpen(false)} onDone={report} />}

      {voidTarget && (
        <VoidDialog
          award={voidTarget}
          pending={voidMutation.isPending}
          onClose={() => setVoidTarget(null)}
          onConfirm={(reason) => voidMutation.mutate({ id: voidTarget.id, reason })}
        />
      )}
    </div>
  );
}

function AwardDialog({
  houses,
  rules,
  officerHouseId,
  onClose,
  onDone,
}: {
  houses: HouseOption[];
  rules: PointRule[];
  officerHouseId: number | null;
  onClose: () => void;
  onDone: (ok: boolean, text: string) => void;
}) {
  const queryClient = useQueryClient();
  const [houseId, setHouseId] = useState<number | "">(officerHouseId ?? "");
  const [points, setPoints] = useState("");
  const [remarks, setRemarks] = useState("");
  const [eventId, setEventId] = useState<number | "">("");
  const [ruleId, setRuleId] = useState<number | "">("");
  const [error, setError] = useState<string | null>(null);

  const eventsQuery = useQuery({
    queryKey: ["events", "select", "points"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/events", {
        params: { query: { per_page: 100 } as never },
      });
      return ((data as unknown as ListResult<EventOption>) ?? EMPTY).data;
    },
  });

  const award = useMutation({
    mutationFn: async () => {
      const { error: apiError } = await client.POST("/v1/point-awards", {
        body: {
          house_id: Number(houseId),
          points: Number(points),
          remarks: remarks.trim(),
          event_id: eventId === "" ? null : Number(eventId),
          rule_id: ruleId === "" ? null : Number(ruleId),
        },
      });
      if (apiError) throw new Error(errMessage(apiError, "The award could not be recorded."));
    },
    onSuccess: () => {
      invalidateAfterWrite(queryClient, ["point-awards", "rankings"]);
      onDone(true, "Points awarded.");
      onClose();
    },
    onError: (err: Error) => setError(err.message),
  });

  function submit() {
    setError(null);
    if (houseId === "") return setError("Select the house receiving the points.");
    if (!points || Number.isNaN(Number(points)) || Number(points) === 0) {
      return setError("Enter a non-zero signed point value (use a minus for penalties).");
    }
    if (!remarks.trim()) return setError("A reason is required.");
    award.mutate();
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Award points"
      description="Every award is written to the append-only ledger with your name as the awarding user."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={award.isPending}>
            {award.isPending ? "Recording…" : "Award points"}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium">House</span>
          <select
            value={houseId}
            disabled={officerHouseId !== null}
            onChange={(e) => setHouseId(e.target.value === "" ? "" : Number(e.target.value))}
            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm disabled:opacity-60"
          >
            <option value="">Select a house…</option>
            {houses.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </label>

        <Field
          label="Points (signed)"
          type="number"
          inputMode="numeric"
          value={points}
          onChange={(e) => setPoints(e.target.value)}
          hint="Positive to award, negative for a penalty."
        />

        <Field label="Reason" value={remarks} onChange={(e) => setRemarks(e.target.value)} />

        <label className="block space-y-1.5">
          <span className="block text-sm font-medium">Event (optional)</span>
          <select
            value={eventId}
            onChange={(e) => setEventId(e.target.value === "" ? "" : Number(e.target.value))}
            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
          >
            <option value="">None</option>
            {eventsQuery.data?.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="block text-sm font-medium">Rule (optional)</span>
          <select
            value={ruleId}
            onChange={(e) => setRuleId(e.target.value === "" ? "" : Number(e.target.value))}
            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
          >
            <option value="">None</option>
            {rules
              .filter((r) => r.is_active)
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
          </select>
        </label>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}

function RuleDialog({
  onClose,
  onDone,
}: {
  onClose: () => void;
  onDone: (ok: boolean, text: string) => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [points, setPoints] = useState("");
  const [error, setError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: async () => {
      const { error: apiError } = await client.POST("/v1/point-rules", {
        body: {
          name: name.trim(),
          description: description.trim() || null,
          points: Number(points),
          is_active: true,
        },
      });
      if (apiError) throw new Error(errMessage(apiError, "The rule could not be created."));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["point-rules"] });
      onDone(true, "Point rule created.");
      onClose();
    },
    onError: (err: Error) => setError(err.message),
  });

  function submit() {
    setError(null);
    if (!name.trim()) return setError("Enter a rule name.");
    if (!points || Number.isNaN(Number(points)) || Number(points) === 0) {
      return setError("Enter a non-zero signed point value.");
    }
    create.mutate();
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="New point rule"
      description="Rules describe how points are earned. A rule's value is signed like the ledger's."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={create.isPending}>
            {create.isPending ? "Creating…" : "Create rule"}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <Field
          label="Description (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <Field
          label="Points"
          type="number"
          inputMode="numeric"
          value={points}
          onChange={(e) => setPoints(e.target.value)}
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}

function VoidDialog({
  award,
  pending,
  onClose,
  onConfirm,
}: {
  award: PointAward;
  pending: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  return (
    <Dialog
      open
      onClose={onClose}
      title="Void point award"
      description={`Reverses ${award.points > 0 ? `+${award.points}` : award.points} points${award.house?.name ? ` for ${award.house.name}` : ""}. The original row stays visible.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={pending}
            onClick={() => {
              if (!reason.trim()) {
                setError("A reason is required to void an award.");
                return;
              }
              onConfirm(reason.trim());
            }}
          >
            {pending ? "Voiding…" : "Confirm void"}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
