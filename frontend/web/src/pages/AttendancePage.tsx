import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardCheck, Trash2 } from "lucide-react";
import { client } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { HouseBadge } from "@/components/ui/HouseBadge";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatValue } from "@/components/ui/StatValue";
import { Surface } from "@/components/ui/Surface";
import { Table, TableShell, Td, Th, Tr } from "@/components/ui/Table";
import { useAuth } from "@/features/auth/AuthContext";
import { formatLongDate } from "@/lib/format";
import { cn } from "@/lib/utils";

interface HouseRow {
  house_id: number;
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
  const [recordOpen, setRecordOpen] = useState(false);
  const [correctTarget, setCorrectTarget] = useState<AttendanceRow | null>(null);
  const [banner, setBanner] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  const eventsQuery = useQuery({
    queryKey: ["events", "select", "attendance"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/events", { params: { query: { per_page: 100 } as never } });
      const body = data as unknown as { data?: EventOption[] };
      return body?.data ?? [];
    },
  });

  const housesQuery = useQuery({
    queryKey: ["houses", "select"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/houses", { params: { query: { per_page: 100 } as never } });
      const body = data as unknown as { data?: HouseRow[] };
      return body?.data ?? [];
    },
  });

  const summaryQuery = useQuery({
    queryKey: ["attendance", "summary", eventId],
    enabled: eventId !== null,
    queryFn: async () => {
      const { data } = await client.GET("/v1/events/{event}/attendance/summary", {
        params: { path: { event: eventId! } },
      });
      const body = data as unknown as { by_house?: HouseSummary[] };
      return body?.by_house ?? [];
    },
  });

  const rowsQuery = useQuery({
    queryKey: ["attendance", "rows", eventId],
    enabled: eventId !== null,
    queryFn: async () => {
      const { data } = await client.GET("/v1/events/{event}/attendance", {
        params: { path: { event: eventId! }, query: { per_page: 100 } as never },
      });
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
      queryClient.invalidateQueries({ queryKey: ["attendance"] });
      setBanner({ tone: "ok", text: "Attendance removed; the correction stays in the audit trail." });
      setCorrectTarget(null);
    },
    onError: (err: Error) => setBanner({ tone: "err", text: err.message }),
  });

  const selectedEvent = eventsQuery.data?.find((event) => event.id === eventId);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Records"
        title="Attendance"
        description="Check-in totals per house, the full attendance list for an event, and manual records for eligible students. Choose an event to load it."
      />

      {banner && (
        <p
          role="status"
          className={cn(
            "rounded-lg border px-3 py-2 text-sm",
            banner.tone === "ok"
              ? "border-emerald-600/30 bg-emerald-600/5 text-emerald-800"
              : "border-destructive/30 bg-destructive/5 text-destructive",
          )}
        >
          {banner.text}
        </p>
      )}

      <Surface tone="sunken" padding="sm" className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1 space-y-1.5">
          <label htmlFor="attendance-event" className="block text-sm font-medium">
            Event
          </label>
          <DataState
            query={eventsQuery}
            empty={(events) => events.length === 0}
            emptyHint="Attendance becomes available once events exist."
            skeleton={<Skeleton className="h-10 w-full" />}
            render={(events) => (
              <select
                id="attendance-event"
                value={eventId ?? ""}
                onChange={(e) => setEventId(e.target.value ? Number(e.target.value) : null)}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm focus-visible:border-ring"
              >
                <option value="">Select an event…</option>
                {events.map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.title}
                    {event.status === "completed" ? " (completed)" : ""}
                  </option>
                ))}
              </select>
            )}
          />
        </div>

        {isStaff && eventId !== null && (
          <Button onClick={() => setRecordOpen(true)}>
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            Record attendance
          </Button>
        )}
      </Surface>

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
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-subtle">
                      Recorded for
                    </p>
                    <p className="mt-1 text-lg font-semibold tracking-tight">
                      {selectedEvent?.title ?? "Selected event"}
                    </p>
                  </div>
                  <div className="text-right">
                    <StatValue value={totalPresent} className="text-3xl font-semibold" />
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
                          housesQuery.data?.find((house) => house.house_id === summary.house_id)?.name ??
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
                                    className="block h-full rounded-full bg-primary"
                                    style={{ width: `${share}%` }}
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
          render={(rows) => (
            <TableShell>
              <Table className="min-w-[680px]">
                <caption className="sr-only">Attendance records for the selected event.</caption>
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
                  {rows.map((row) => (
                    <Tr key={row.id}>
                      <Td className="font-medium">
                        {row.student?.name ?? `Student #${row.student_id}`}
                        {row.student?.student_number && (
                          <span className="ml-2 font-mono text-xs text-muted-foreground">
                            {row.student.student_number}
                          </span>
                        )}
                      </Td>
                      <Td>
                        <HouseBadge name={row.house?.name ?? `House #${row.house_id}`} />
                      </Td>
                      <Td className="text-xs capitalize text-muted-foreground">
                        {row.method ?? "—"}
                        {row.method === "manual" && row.manual_reason && (
                          <span className="mt-0.5 block normal-case">{row.manual_reason}</span>
                        )}
                      </Td>
                      <Td className="text-xs text-muted-foreground">{formatLongDate(row.checked_in_at)}</Td>
                      {isStaff && (
                        <Td className="text-right">
                          <Button variant="ghost" size="sm" onClick={() => setCorrectTarget(row)}>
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
        />
      )}

      {recordOpen && eventId !== null && (
        <RecordDialog
          eventId={eventId}
          onClose={() => setRecordOpen(false)}
          onDone={(text) => {
            setBanner({ tone: "ok", text });
            setRecordOpen(false);
            queryClient.invalidateQueries({ queryKey: ["attendance"] });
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
      const { data } = await client.GET("/v1/students", { params: { query: { per_page: 100 } as never } });
      return ((data as unknown as { data?: StudentOption[] })?.data) ?? [];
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
            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
          >
            <option value="">{studentsQuery.isPending ? "Loading students…" : "Select a student…"}</option>
            {studentsQuery.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name} · {s.student_number}
              </option>
            ))}
          </select>
        </label>
        <Field label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        {error && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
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
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
    </Dialog>
  );
}
