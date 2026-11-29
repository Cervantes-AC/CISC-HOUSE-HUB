import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardCheck, RefreshCw, Search, Trash2 } from "lucide-react";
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
import { Segmented, type SegmentedOption } from "@/components/ui/Segmented";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatValue } from "@/components/ui/StatValue";
import { Table, TableShell, Td, Th, Tr } from "@/components/ui/Table";
import { useAuth } from "@/features/auth/AuthContext";
import { formatDate, formatTime } from "@/lib/format";
import { groupEvents } from "@/lib/eventGroups";
import { houseBrand } from "@/lib/branding";
import { cn } from "@/lib/utils";
import { invalidateAfterWrite } from "@/lib/invalidate";

/** Mirrors AttendanceMethod in the backend enum. */
const METHOD_LABELS: Record<string, string> = {
  qr_geofence: "QR check-in",
  manual: "Manual",
};

/** `all` keeps both capture methods; the enum values are the API strings. */
type MethodFilter = "all" | "qr_geofence" | "manual";

const METHOD_OPTIONS: SegmentedOption<MethodFilter>[] = [
  { value: "all", label: "All methods" },
  { value: "qr_geofence", label: "QR check-in" },
  { value: "manual", label: "Manual" },
];

interface HouseRow {
  id: number;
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
  starts_at: string | null;
  venue_name: string | null;
}

interface StudentOption {
  id: number;
  full_name: string;
  student_number: string;
}

interface AttendanceRow {
  id: number;
  event_id: number;
  student_id: number;
  house_id: number;
  method: string | null;
  checked_in_at: string | null;
  manual_reason: string | null;
  student?: { student_number: string; name: string } | null;
  house?: { id: number; name: string } | null;
}

function errMessage(error: unknown, fallback: string): string {
  const payload = error as { message?: string; errors?: Record<string, string[]> } | undefined;
  const first = payload?.errors ? Object.values(payload.errors).flat()[0] : undefined;
  return first ?? payload?.message ?? fallback;
}

export function AttendancePage() {
  const { user } = useAuth();
  const isStaff = user?.role === "admin" || user?.role === "house_officer";
  const queryClient = useQueryClient();

  const [eventId, setEventId] = useState<number | null>(null);
  const [rowSearch, setRowSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState<MethodFilter>("all");
  const [recordOpen, setRecordOpen] = useState(false);
  const [correctTarget, setCorrectTarget] = useState<AttendanceRow | null>(null);
  const [banner, setBanner] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  const eventsQuery = useQuery({
    queryKey: ["events", "select", "attendance"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/events", {
        params: { query: { per_page: 100 } as never },
      });
      const body = data as unknown as { data?: EventOption[] };
      return body?.data ?? [];
    },
  });

  const housesQuery = useQuery({
    queryKey: ["houses", "select"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/houses", {
        params: { query: { per_page: 100 } as never },
      });
      const body = data as unknown as { data?: HouseRow[] };
      return body?.data ?? [];
    },
  });

  const summaryQuery = useQuery({
    queryKey: ["attendance", "summary", eventId],
    enabled: eventId !== null,
    queryFn: async () => {
      const { data, error } = await client.GET("/v1/events/{event}/attendance/summary", {
        params: { path: { event: eventId! } },
      });
      if (error) throw new Error(errMessage(error, "The attendance summary could not be loaded."));
      const body = data as unknown as { data?: { by_house?: HouseSummary[] } };
      return body?.data?.by_house ?? [];
    },
  });

  const rowsQuery = useQuery({
    queryKey: ["attendance", "rows", eventId],
    enabled: eventId !== null,
    queryFn: async () => {
      const { data, error } = await client.GET("/v1/events/{event}/attendance", {
        params: { path: { event: eventId! }, query: { per_page: 100 } as never },
      });
      if (error) throw new Error(errMessage(error, "The attendance rows could not be loaded."));
      return (data as unknown as { data?: AttendanceRow[] })?.data ?? [];
    },
  });

  const correctMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason: string }) => {
      const { error } = await client.DELETE("/v1/attendance/{attendance}", {
        params: { path: { attendance: id }, query: { reason } },
      });
      if (error) throw new Error(errMessage(error, "The record could not be removed."));
    },
    onSuccess: () => {
      // The event's roster and the attendance report both derive from this row.
      invalidateAfterWrite(queryClient, ["attendance", "reports"]);
      setBanner({
        tone: "ok",
        text: "Attendance removed; the correction stays in the audit trail.",
      });
      setCorrectTarget(null);
    },
    onError: (err: Error) => setBanner({ tone: "err", text: err.message }),
  });

  const selectedEvent = eventsQuery.data?.find((event) => event.id === eventId);

  const hasRowFilters = Boolean(rowSearch) || methodFilter !== "all";

  // The roster arrives as a single page-load, so narrowing it is local.
  function filterRows(rows: AttendanceRow[]): AttendanceRow[] {
    const terms = rowSearch.trim().toLowerCase();

    return rows.filter((row) => {
      if (methodFilter !== "all" && row.method !== methodFilter) return false;
      if (!terms) return true;

      return [row.student?.name, row.student?.student_number, row.house?.name]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(terms);
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Records"
        title="Attendance"
        description="Who attended each event, by house, with manual records for students who could not scan."
        actions={
          <IconButton
            label="Refresh attendance"
            icon={RefreshCw}
            busy={rowsQuery.isFetching || summaryQuery.isFetching}
            disabled={eventId === null}
            onClick={() => {
              rowsQuery.refetch();
              summaryQuery.refetch();
            }}
          />
        }
      />

      {banner && (
        <Banner tone={banner.tone} onDismiss={() => setBanner(null)}>
          {banner.text}
        </Banner>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[19rem_minmax(0,1fr)]">
        <DataState
          query={eventsQuery}
          empty={(events) => events.length === 0}
          emptyHint="Attendance becomes available once events exist."
          skeleton={<Skeleton className="h-72 w-full" />}
          render={(events) => (
            <nav
              aria-label="Events"
              className="max-h-72 overflow-y-auto rounded-panel border border-border bg-card lg:sticky lg:top-20 lg:max-h-[calc(100vh-7rem)]"
            >
              {groupEvents(events).map((group) => (
                <div key={group.label}>
                  <p className="sticky top-0 border-b border-border bg-surface-2 px-4 py-1.5 text-sm font-semibold text-ink-subtle">
                    {group.label}
                  </p>
                  <ul className="divide-y divide-border border-b border-border">
                    {group.events.map((event) => (
                      <li key={event.id}>
                        <button
                          type="button"
                          aria-pressed={eventId === event.id}
                          onClick={() => setEventId(event.id)}
                          className={cn(
                            "block w-full border-l-[3px] px-3.5 py-2.5 text-left transition-colors focus-visible:-outline-offset-2",
                            eventId === event.id
                              ? "border-primary bg-accent"
                              : "border-transparent hover:bg-surface-2",
                          )}
                        >
                          <span className="block font-semibold">{event.title}</span>
                          <span className="block text-sm text-muted-foreground">
                            {formatDate(event.starts_at)}
                            {event.venue_name ? `, ${event.venue_name}` : ""}
                          </span>
                          <span
                            className={cn(
                              "text-[13px] font-semibold capitalize",
                              group.live ? "text-warning" : "text-ink-subtle",
                            )}
                          >
                            {group.live ? "Live now" : event.status}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          )}
        />

        <div className="min-w-0 space-y-4">
          {eventId === null && (
            <p className="rounded-panel border border-dashed border-line-strong px-6 py-14 text-center text-muted-foreground">
              Choose an event to see who attended.
            </p>
          )}

          {eventId !== null && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl">{selectedEvent?.title ?? "Selected event"}</h2>
              {isStaff && (
                <Button onClick={() => setRecordOpen(true)}>
                  <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                  Record attendance
                </Button>
              )}
            </div>
          )}

      {eventId !== null && (
        <FilterBar
          label="Filter attendance rows"
          onClear={() => {
            setRowSearch("");
            setMethodFilter("all");
          }}
          clearDisabled={!hasRowFilters}
        >
          <div className="relative w-full sm:w-60">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search attendance by student or house"
              placeholder="Search student or house…"
              value={rowSearch}
              onChange={(e) => setRowSearch(e.target.value)}
              className="control rounded-full pl-9 pr-3"
            />
          </div>

          <Segmented
            label="Filter by capture method"
            options={METHOD_OPTIONS}
            value={methodFilter}
            onChange={setMethodFilter}
          />
        </FilterBar>
      )}

      {eventId !== null && (
        <DataState
          query={summaryQuery}
          empty={(rows) => rows.length === 0}
          emptyHint="No attendance has been recorded for this event yet."
          render={(summaries) => {
            const totalPresent = summaries.reduce((sum, row) => sum + row.present, 0);
            const maxPresent = Math.max(1, ...summaries.map((row) => row.present));

            return (
              <div className="space-y-4">
                <div className="flex justify-start">
                  <div>
                    <StatValue
                      value={totalPresent}
                      className="text-[2rem] font-medium tracking-[-0.03em]"
                    />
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
                          housesQuery.data?.find((house) => house.id === summary.house_id)?.name ??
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
                                    className="block h-full rounded-full"
                                    style={{
                                      width: `${share}%`,
                                      backgroundColor: houseBrand(name)?.colorVar ?? "var(--primary)",
                                    }}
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

      {eventId !== null && (
        <DataState
          query={rowsQuery}
          empty={(rows) => rows.length === 0}
          emptyHint="No individual attendance rows are visible to you for this event."
          render={(rows) => {
            const visible = filterRows(rows);

            return (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-ink-subtle">
                    {hasRowFilters ? `${visible.length} of ${rows.length}` : rows.length}{" "}
                    {rows.length === 1 ? "record" : "records"}
                  </p>
                  <ExportButton
                    filename={`attendance-event-${eventId}-page.csv`}
                    label="Export"
                    rows={visible}
                    columns={[
                      { header: "Student", value: (row) => row.student?.name ?? "" },
                      { header: "Student number", value: (row) => row.student?.student_number },
                      { header: "House", value: (row) => row.house?.name ?? "" },
                      {
                        header: "Method",
                        value: (row) =>
                          row.method ? (METHOD_LABELS[row.method] ?? row.method) : "",
                      },
                      { header: "Checked in", value: (row) => row.checked_in_at },
                      { header: "Manual reason", value: (row) => row.manual_reason },
                    ]}
                  />
                </div>

                {visible.length === 0 ? (
                  <p className="rounded-panel border border-dashed border-border bg-surface-2/35 px-5 py-10 text-center text-sm text-muted-foreground">
                    No records match these filters. Clear one to widen the list.
                  </p>
                ) : (
                  <TableShell>
                    <Table className="min-w-[680px]">
                      <caption className="sr-only">
                        Attendance records for the selected event.
                      </caption>
                      <thead>
                        <tr>
                          <Th>Student</Th>
                          <Th>House</Th>
                          <Th>Method</Th>
                          <Th>Checked in</Th>
                          {isStaff && <Th className="text-right">Actions</Th>}
                        </tr>
                      </thead>
                      <tbody>
                        {visible.map((row) => (
                          <Tr key={row.id}>
                            <Td className="font-medium">
                              {row.student?.name ?? `Student #${row.student_id}`}
                              {row.student?.student_number && (
                                <span className="block font-mono text-xs font-normal text-muted-foreground">
                                  {row.student.student_number}
                                </span>
                              )}
                            </Td>
                            <Td>
                              <HouseBadge name={row.house?.name ?? `House #${row.house_id}`} />
                            </Td>
                            <Td className="text-xs text-muted-foreground">
                              {row.method ? (METHOD_LABELS[row.method] ?? row.method) : "—"}
                              {row.method === "manual" && row.manual_reason && (
                                <span className="mt-0.5 block">{row.manual_reason}</span>
                              )}
                            </Td>
                            <Td className="text-xs text-muted-foreground">
                              <span className="whitespace-nowrap">
                                {formatDate(row.checked_in_at)}, {formatTime(row.checked_in_at)}
                              </span>
                            </Td>
                            {isStaff && (
                              <Td className="text-right">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setCorrectTarget(row)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  Correct
                                </Button>
                              </Td>
                            )}
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  </TableShell>
                )}
              </div>
            );
          }}
        />
      )}

        </div>
      </div>

      {recordOpen && eventId !== null && (
        <RecordDialog
          eventId={eventId}
          onClose={() => setRecordOpen(false)}
          onDone={(text) => {
            setBanner({ tone: "ok", text });
            setRecordOpen(false);
            invalidateAfterWrite(queryClient, ["attendance", "reports"]);
          }}
          onError={(text) => setBanner({ tone: "err", text })}
        />
      )}

      {correctTarget && (
        <CorrectDialog
          row={correctTarget}
          pending={correctMutation.isPending}
          onClose={() => setCorrectTarget(null)}
          onConfirm={(reason) => correctMutation.mutate({ id: correctTarget.id, reason })}
        />
      )}
    </div>
  );
}

function RecordDialog({
  eventId,
  onClose,
  onDone,
  onError,
}: {
  eventId: number;
  onClose: () => void;
  onDone: (text: string) => void;
  onError: (text: string) => void;
}) {
  const [studentId, setStudentId] = useState<number | "">("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Officers receive their own house's students; admins receive the full roster
  // — the server applies the same scope, the UI just reflects it.
  const studentsQuery = useQuery({
    queryKey: ["students", "select", "attendance"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/students", {
        params: { query: { per_page: 100 } as never },
      });
      return (data as unknown as { data?: StudentOption[] })?.data ?? [];
    },
  });

  const record = useMutation({
    mutationFn: async () => {
      const { error: apiError } = await client.POST("/v1/events/{event}/attendance", {
        params: { path: { event: eventId } },
        body: { student_id: Number(studentId), reason: reason.trim() },
      });
      if (apiError) throw new Error(errMessage(apiError, "Attendance could not be recorded."));
    },
    onSuccess: () => onDone("Attendance recorded manually."),
    onError: (err: Error) => {
      setError(err.message);
      onError(err.message);
    },
  });

  function submit() {
    setError(null);
    if (studentId === "") return setError("Choose the student who was present.");
    if (!reason.trim()) return setError("A reason is required for a manual record.");
    record.mutate();
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Record attendance"
      description="Manual entries are for students who could not check in via QR. The reason is mandatory and audited."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={record.isPending}>
            {record.isPending ? "Recording…" : "Record"}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium">Student</span>
          <select
            value={studentId}
            onChange={(e) => setStudentId(e.target.value === "" ? "" : Number(e.target.value))}
            className="control"
          >
            <option value="">
              {studentsQuery.isPending ? "Loading students…" : "Select a student…"}
            </option>
            {studentsQuery.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name} · {s.student_number}
              </option>
            ))}
          </select>
        </label>
        <Field label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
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

function CorrectDialog({
  row,
  pending,
  onClose,
  onConfirm,
}: {
  row: AttendanceRow;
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
      title="Correct attendance"
      description={`Removes the record for ${row.student?.name ?? `student #${row.student_id}`}. The removal is audited with your reason.`}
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
                setError("A reason is required.");
                return;
              }
              onConfirm(reason.trim());
            }}
          >
            {pending ? "Removing…" : "Remove record"}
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
