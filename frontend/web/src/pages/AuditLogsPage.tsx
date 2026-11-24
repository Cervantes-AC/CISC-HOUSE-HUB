import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw, ScanSearch } from "lucide-react";
import { client } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { DataState } from "@/components/ui/DataState";
import { Dialog } from "@/components/ui/Dialog";
import { ExportButton } from "@/components/ui/ExportButton";
import { FilterBar } from "@/components/ui/FilterBar";
import { IconButton } from "@/components/ui/IconButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { Segmented, type SegmentedOption } from "@/components/ui/Segmented";
import { Table, TableShell, Td, Th, Tr } from "@/components/ui/Table";
import { formatDate, formatLongDate, formatTime } from "@/lib/format";
import { RANGE_OPTIONS, type RangePreset } from "@/lib/ranges";

/**
 * Audit trail reader. The filter values below are the exact strings the API
 * writes, taken from the `audit->record(...)` calls in the backend services and
 * controllers — the `entity_type` column holds short names ("user", "event"),
 * never the fully-qualified model class.
 */
interface AuditEntry {
  id: number;
  action: string;
  entity_type: string | null;
  entity_id: number | null;
  // AuditLogResource eager-loads the actor as a nested user object.
  actor: { id: number; full_name: string; email: string; role: string } | null;
  actor_user_id: number | null;
  created_at: string;
}

interface ListResult {
  data: AuditEntry[];
  meta: { current_page: number; last_page: number; total: number };
}

/** The show endpoint adds the diff payload the list resource omits. */
interface AuditDetail extends AuditEntry {
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  ip_address: string | null;
  client_platform: string | null;
}

const ENTITY_TYPES: { value: string; label: string }[] = [
  { value: "attendance", label: "Attendance" },
  { value: "announcement", label: "Announcement" },
  { value: "event", label: "Event" },
  { value: "house", label: "House" },
  { value: "house_assignment", label: "House assignment" },
  { value: "point_award", label: "Point award" },
  { value: "point_rule", label: "Point rule" },
  { value: "student", label: "Student" },
  { value: "user", label: "User account" },
];

/** Grouped by the domain prefix of the action string. */
const ACTIONS_BY_DOMAIN: { domain: string; label: string; actions: string[] }[] = [
  {
    domain: "user",
    label: "User accounts",
    actions: [
      "user.create",
      "user.update",
      "user.approved",
      "user.rejected",
      "user.suspended",
      "user.reactivated",
      "user.password_reset_requested",
    ],
  },
  {
    domain: "student",
    label: "Students",
    actions: ["student.create", "student.update", "student.deactivate", "student.record_linked"],
  },
  {
    domain: "house",
    label: "Houses",
    actions: ["house.create", "house.update", "house.delete", "house.assign", "house.transfer"],
  },
  {
    domain: "event",
    label: "Events",
    actions: ["event.create", "event.update", "event.status", "event.delete"],
  },
  {
    domain: "attendance",
    label: "Attendance",
    actions: ["attendance.manual", "attendance.checkin", "attendance.delete"],
  },
  {
    domain: "point",
    label: "Points",
    actions: ["point.award", "point.void", "point_rule.create", "point_rule.update"],
  },
  {
    domain: "announcement",
    label: "Announcements",
    actions: [
      "announcement.create",
      "announcement.update",
      "announcement.publish",
      "announcement.archive",
    ],
  },
];

/** Verb → words, so a pill reads "User · password reset requested". */
const VERB_LABELS: Record<string, string> = {
  "user.create": "created",
  "user.update": "updated",
  "user.approved": "approved",
  "user.rejected": "rejected",
  "user.suspended": "suspended",
  "user.reactivated": "reactivated",
  "user.password_reset_requested": "password reset requested",
  "student.create": "created",
  "student.update": "updated",
  "student.deactivate": "deactivated",
  "student.record_linked": "record linked",
  "house.create": "created",
  "house.update": "updated",
  "house.delete": "deleted",
  "house.assign": "member assigned",
  "house.transfer": "member transferred",
  "event.create": "created",
  "event.update": "updated",
  "event.status": "status changed",
  "event.delete": "deleted",
  "attendance.manual": "recorded manually",
  "attendance.checkin": "checked in",
  "attendance.delete": "record deleted",
  "point.award": "awarded",
  "point.void": "voided",
  "point_rule.create": "rule created",
  "point_rule.update": "rule updated",
  "announcement.create": "created",
  "announcement.update": "updated",
  "announcement.publish": "published",
  "announcement.archive": "archived",
};

const ENTITY_LABELS = new Map(ENTITY_TYPES.map((t) => [t.value, t.label]));

/** Falls back to the raw string so a newly added backend action still reads. */
function describeAction(action: string): string {
  const [domain, ...rest] = action.split(".");
  const domainLabel = (ENTITY_LABELS.get(domain) ?? domain).replace(/^\w/, (c) => c.toUpperCase());
  const verb = VERB_LABELS[action] ?? rest.join(".").replace(/_/g, " ");
  return verb ? `${domainLabel} · ${verb}` : domainLabel;
}

/**
 * The API compares `created_at` (stored in UTC) against the raw string it is
 * given, so a bare `YYYY-MM-DD` would shift the window by the Manila offset.
 * These anchor the picked calendar day to its real PHT boundaries.
 */
function phtStartOfDay(date: string): string {
  return new Date(`${date}T00:00:00+08:00`).toISOString();
}

function phtEndOfDay(date: string): string {
  return new Date(`${date}T23:59:59.999+08:00`).toISOString();
}

const DAY_MS = 86_400_000;

/** Calendar day (YYYY-MM-DD) that a moment falls on in Manila. */
function phtDay(moment: Date): string {
  return new Date(moment.getTime() + 8 * 60 * 60 * 1_000).toISOString().slice(0, 10);
}

/**
 * The date-input pair a preset stands for. Resolved on every render so the
 * active preset is derived from the pickers rather than tracked beside them —
 * a hand-typed range simply matches no preset and nothing claims to be on.
 */
function presetBounds(preset: RangePreset): { from: string; to: string } {
  if (preset === "all") return { from: "", to: "" };

  const days = Number.parseInt(preset, 10);
  const now = Date.now();
  return {
    from: phtDay(new Date(now - (days - 1) * DAY_MS)),
    to: phtDay(new Date(now)),
  };
}

/** Audit payloads are arbitrary JSON; print scalars plainly and objects as-is. */
function formatValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function ValueTable({ label, values }: { label: string; values: Record<string, unknown> | null }) {
  const entries = values ? Object.entries(values) : [];

  return (
    <div className="space-y-1.5">
      <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">{label}</h3>
      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">Not recorded for this action.</p>
      ) : (
        <dl className="space-y-1.5 rounded-panel border border-border bg-surface-2 p-3 text-sm">
          {entries.map(([key, value]) => (
            <div key={key} className="flex flex-wrap gap-x-3">
              <dt className="min-w-32 font-mono text-[11px] text-ink-subtle">{key}</dt>
              <dd className="break-all text-foreground">{formatValue(value)}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

const FILTER_CLASS = "control h-9 w-auto px-2.5";

/** The action list is longer than an entity name, so it gets its own width. */
const ACTION_FILTER_CLASS = `${FILTER_CLASS} min-w-0 flex-1 sm:min-w-[15rem] sm:flex-none`;

/**
 * The preset pills borrow the shared range vocabulary, but `""` is added so the
 * group can render with nothing pressed while a hand-typed range is in effect.
 */
const RANGE_PILLS: ReadonlyArray<SegmentedOption<RangePreset | "">> = RANGE_OPTIONS;

export function AuditLogsPage() {
  const [entityType, setEntityType] = useState("");
  const [action, setAction] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [detailId, setDetailId] = useState<number | null>(null);

  const query = useQuery({
    queryKey: ["audit-logs", "list", entityType, action, dateFrom, dateTo, page, perPage],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, per_page: perPage };
      if (entityType) params.entity_type = entityType;
      if (action) params.action = action;
      if (dateFrom) params.from = phtStartOfDay(dateFrom);
      if (dateTo) params.to = phtEndOfDay(dateTo);
      // Controller reads raw query(); Scramble doesn't emit typed params for this route.
      const { data, error } = await client.GET("/v1/audit-logs", {
        params: { query: params as never },
      });
      // A rejected request must never read as "no entries": the table has to
      // say the trail could not be loaded.
      if (error) throw new Error(error.message ?? "The audit trail could not be loaded.");

      return (
        (data as unknown as ListResult) ?? {
          data: [],
          meta: { current_page: 1, last_page: 1, total: 0 },
        }
      );
    },
  });

  // Fetched on demand: the list resource drops the diff payload, so a row only
  // pays for `old_values`/`new_values` when a reader opens it.
  const detailQuery = useQuery({
    queryKey: ["audit-logs", "entry", detailId],
    enabled: detailId !== null,
    queryFn: async () => {
      const { data, error } = await client.GET("/v1/audit-logs/{auditLog}", {
        params: { path: { auditLog: detailId as number } },
      });
      if (error) throw new Error(error.message ?? "The entry could not be loaded.");

      return (data as unknown as { data: AuditDetail }).data;
    },
  });

  // Any filter change returns to the first page, so a narrowed result never
  // opens on a page index the server no longer has.
  function updateFilter(setter: (value: string) => void) {
    return (value: string) => {
      setter(value);
      setPage(1);
    };
  }

  const hasFilters = Boolean(entityType || action || dateFrom || dateTo);

  // Which preset the two pickers currently spell out exactly; empty when the
  // reader typed a range of their own, so no pill claims to be selected.
  const activeRange =
    RANGE_OPTIONS.find((option) => {
      const bounds = presetBounds(option.value);
      return bounds.from === dateFrom && bounds.to === dateTo;
    })?.value ?? "";

  function applyPreset(preset: RangePreset) {
    const bounds = presetBounds(preset);
    setDateFrom(bounds.from);
    setDateTo(bounds.to);
    setPage(1);
  }

  function resetFilters() {
    setEntityType("");
    setAction("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Audit Log"
        description="Every state-changing action recorded by the API, with its actor, target record and Manila timestamp. Entries are append-only and cannot be edited."
        actions={
          <IconButton
            label="Refresh audit trail"
            icon={RefreshCw}
            busy={query.isFetching}
            onClick={() => query.refetch()}
          />
        }
      />

      <div className="space-y-3">
        <FilterBar label="Audit filters" onClear={resetFilters} clearDisabled={!hasFilters}>
          <label className="inline-flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
            Entity
            <select
              value={entityType}
              onChange={(e) => updateFilter(setEntityType)(e.target.value)}
              className={FILTER_CLASS}
            >
              <option value="">All entities</option>
              {ENTITY_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex max-w-full items-center gap-2 text-[0.8125rem] text-muted-foreground">
            Action
            <select
              value={action}
              onChange={(e) => updateFilter(setAction)(e.target.value)}
              className={ACTION_FILTER_CLASS}
            >
              <option value="">All actions</option>
              {ACTIONS_BY_DOMAIN.map((group) => (
                <optgroup key={group.domain} label={group.label}>
                  {group.actions.map((value) => (
                    <option key={value} value={value}>
                      {describeAction(value)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
            From
            <input
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(e) => updateFilter(setDateFrom)(e.target.value)}
              className={FILTER_CLASS}
            />
          </label>

          <label className="inline-flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
            To
            <input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(e) => updateFilter(setDateTo)(e.target.value)}
              className={FILTER_CLASS}
            />
          </label>
        </FilterBar>

        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            label="Quick date range"
            options={RANGE_PILLS}
            value={activeRange}
            onChange={(value) => {
              if (value !== "") applyPreset(value);
            }}
          />
          <p className="text-xs text-muted-foreground">
            Dates are read in Philippine time (UTC+8), the timezone the school runs on.
          </p>
        </div>
      </div>

      <DataState
        query={query}
        empty={(d) => d.data.length === 0}
        emptyHint={
          hasFilters
            ? "No entries match these filters. Widen the range or clear them."
            : "Actions will be recorded here as they happen."
        }
        onRetry={() => query.refetch()}
        render={(result) => (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                {result.meta.total} {result.meta.total === 1 ? "entry" : "entries"}
                {hasFilters && " matching"}
              </p>
              <ExportButton
                filename="audit-log-page.csv"
                label="Export"
                rows={result.data}
                columns={[
                  { header: "Entry", value: (entry) => entry.id },
                  { header: "When (UTC)", value: (entry) => entry.created_at },
                  { header: "Actor", value: (entry) => entry.actor?.full_name ?? "System" },
                  { header: "Actor email", value: (entry) => entry.actor?.email },
                  { header: "Action", value: (entry) => entry.action },
                  { header: "Entity type", value: (entry) => entry.entity_type },
                  { header: "Entity id", value: (entry) => entry.entity_id },
                ]}
              />
            </div>

            <TableShell>
              <Table className="min-w-[760px]">
                <caption className="sr-only">
                  Audit trail with actor, action, entity, Manila timestamp and a control to inspect
                  each entry in full.
                </caption>
                <thead>
                  <tr>
                    <Th>User</Th>
                    <Th>Action</Th>
                    <Th>Entity</Th>
                    <Th className="text-right">Record</Th>
                    <Th>When (PHT)</Th>
                    <Th className="text-right">
                      <span className="sr-only">Entry actions</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.map((entry) => (
                    <Tr key={entry.id}>
                      <Td className="font-medium">
                        {entry.actor?.full_name ?? "System"}
                        {entry.actor?.email && (
                          <span className="block text-xs font-normal text-muted-foreground">
                            {entry.actor.email}
                          </span>
                        )}
                      </Td>
                      <Td>
                        <span
                          title={entry.action}
                          className="inline-flex rounded-full border border-border bg-surface-2 px-2 py-0.5 font-mono text-[11px]"
                        >
                          {describeAction(entry.action)}
                        </span>
                      </Td>
                      <Td className="text-muted-foreground">
                        {entry.entity_type
                          ? (ENTITY_LABELS.get(entry.entity_type) ?? entry.entity_type)
                          : "—"}
                      </Td>
                      <Td className="text-right">
                        <span className="inline-flex items-center gap-1">
                          <span className="tabular">{entry.entity_id ?? "—"}</span>
                          {entry.entity_id !== null && (
                            <CopyButton
                              value={String(entry.entity_id)}
                              label={`Copy ${entry.entity_type ?? "record"} id ${entry.entity_id}`}
                            />
                          )}
                        </span>
                      </Td>
                      <Td className="whitespace-nowrap text-xs">
                        <time dateTime={entry.created_at} title={formatLongDate(entry.created_at)}>
                          {formatDate(entry.created_at)} · {formatTime(entry.created_at)}
                        </time>
                      </Td>
                      <Td className="text-right">
                        <IconButton
                          label={`Inspect entry ${entry.id}`}
                          icon={ScanSearch}
                          variant="ghost"
                          onClick={() => setDetailId(entry.id)}
                        />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </TableShell>

            <Pagination
              page={result.meta.current_page}
              lastPage={result.meta.last_page}
              total={result.meta.total}
              perPage={perPage}
              onPerPageChange={(value) => {
                setPerPage(value);
                setPage(1);
              }}
              itemLabel="entries"
              onPageChange={setPage}
            />
          </div>
        )}
      />

      <Dialog
        open={detailId !== null}
        onClose={() => setDetailId(null)}
        title="Audit entry"
        description="The recorded change, who made it and the request it arrived on."
        footer={
          <Button variant="secondary" onClick={() => setDetailId(null)}>
            Close
          </Button>
        }
      >
        <DataState
          query={detailQuery}
          onRetry={() => detailQuery.refetch()}
          render={(detail) => (
            <div className="space-y-4">
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                    Entry
                  </dt>
                  <dd className="tabular mt-0.5">#{detail.id}</dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                    When (PHT)
                  </dt>
                  <dd className="mt-0.5">
                    <time dateTime={detail.created_at} title={formatLongDate(detail.created_at)}>
                      {formatDate(detail.created_at)} · {formatTime(detail.created_at)}
                    </time>
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                    Record
                  </dt>
                  <dd className="mt-0.5 flex items-center gap-1">
                    <span>
                      {detail.entity_type
                        ? (ENTITY_LABELS.get(detail.entity_type) ?? detail.entity_type)
                        : "—"}
                      {detail.entity_id !== null && (
                        <span className="tabular"> #{detail.entity_id}</span>
                      )}
                    </span>
                    {detail.entity_id !== null && (
                      <CopyButton
                        value={String(detail.entity_id)}
                        label={`Copy ${detail.entity_type ?? "record"} id ${detail.entity_id}`}
                      />
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                    Actor
                  </dt>
                  <dd className="mt-0.5">
                    {detail.actor?.full_name ?? "System"}
                    {detail.actor?.email && (
                      <span className="block text-xs text-muted-foreground">
                        {detail.actor.email}
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                    IP address
                  </dt>
                  <dd className="tabular mt-0.5">{detail.ip_address ?? "Not recorded"}</dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                    Client platform
                  </dt>
                  <dd className="mt-0.5">{detail.client_platform ?? "Unknown"}</dd>
                </div>
              </dl>

              <ValueTable label="Before" values={detail.old_values} />
              <ValueTable label="After" values={detail.new_values} />
            </div>
          )}
        />
      </Dialog>
    </div>
  );
}
