import { houseBrand } from "@/lib/branding";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Printer, RefreshCw } from "lucide-react";
import { client } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import { ExportButton } from "@/components/ui/ExportButton";
import { FilterBar } from "@/components/ui/FilterBar";
import { HouseBadge } from "@/components/ui/HouseBadge";
import { IconButton } from "@/components/ui/IconButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { Segmented, type SegmentedOption } from "@/components/ui/Segmented";
import { StatValue } from "@/components/ui/StatValue";
import { Surface } from "@/components/ui/Surface";
import { Table, TableShell, Td, Th, Tr } from "@/components/ui/Table";
import { useAuth } from "@/features/auth/AuthContext";
import { AiSummaryPanel } from "@/features/reports/AiSummaryPanel";
import { formatDate, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Backend report envelopes (ReportController):
 * - GET /v1/reports/membership → { data: StudentResource[] (roster),
 *   meta: { …pagination, houses: [{house_id, name, members}],
 *           by_course_year: [{course, year_level, members}] } }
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

interface CourseYearRow {
  course: string;
  year_level: number;
  members: number;
}

interface MembershipResult {
  houses: HouseMemberRow[];
  byCourseYear: CourseYearRow[];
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

interface HouseOption {
  id: number;
  name: string;
}

interface EventOption {
  id: number;
  title: string;
}

type Tab = "membership" | "attendance";

const TABS: Tab[] = ["membership", "attendance"];

/** Mirrors AttendanceMethod; `all` leaves the API's own default in place. */
type MethodFilter = "" | "qr_geofence" | "manual";

const METHOD_OPTIONS: SegmentedOption<MethodFilter>[] = [
  { value: "", label: "All methods" },
  { value: "qr_geofence", label: "QR check-in" },
  { value: "manual", label: "Manual" },
];

const THIS_YEAR = new Date().getFullYear();
const FILTER_CLASS = "control h-9 w-auto px-2.5";

export function ReportsPage() {
  const { user } = useAuth();
  const isOfficer = user?.role === "house_officer";

  const [tab, setTab] = useState<Tab>("membership");
  const [dateFrom, setDateFrom] = useState(`${THIS_YEAR}-01-01`);
  const [dateTo, setDateTo] = useState(`${THIS_YEAR}-12-31`);
  const [houseId, setHouseId] = useState<number | "">("");
  const [course, setCourse] = useState("");
  const [yearLevel, setYearLevel] = useState("");
  const [eventId, setEventId] = useState<number | "">("");
  const [method, setMethod] = useState<MethodFilter>("");

  const housesQuery = useQuery({
    queryKey: ["houses", "options"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/houses", {
        params: { query: { per_page: 100 } as never },
      });
      return (data as unknown as { data?: HouseOption[] })?.data ?? [];
    },
  });

  const eventsQuery = useQuery({
    queryKey: ["events", "select", "reports"],
    enabled: tab === "attendance",
    queryFn: async () => {
      const { data } = await client.GET("/v1/events", {
        params: { query: { per_page: 100 } as never },
      });
      return (data as unknown as { data?: EventOption[] })?.data ?? [];
    },
  });

  const membershipQuery = useQuery({
    queryKey: ["reports", "membership", houseId, course, yearLevel],
    enabled: tab === "membership",
    queryFn: async () => {
      const query: Record<string, string | number> = { per_page: 1 };
      // An officer is scoped server-side to their own house; sending the filter
      // explicitly would 403, so the UI only offers it to admins.
      if (!isOfficer && houseId !== "") query.house_id = houseId;
      if (course.trim()) query.course = course.trim();
      if (yearLevel !== "") query.year_level = yearLevel;

      const { data } = await client.GET("/v1/reports/membership", {
        params: { query: query as never },
      });
      const meta = (
        data as unknown as {
          meta?: { total?: number; houses?: HouseMemberRow[]; by_course_year?: CourseYearRow[] };
        }
      )?.meta;
      return {
        houses: meta?.houses ?? [],
        byCourseYear: meta?.by_course_year ?? [],
        total: meta?.total ?? 0,
      } satisfies MembershipResult;
    },
  });

  const attendanceQuery = useQuery({
    queryKey: ["reports", "attendance", dateFrom, dateTo, houseId, eventId, method],
    enabled: tab === "attendance",
    queryFn: async () => {
      const query: Record<string, string | number> = { from: dateFrom, to: dateTo };
      if (!isOfficer && houseId !== "") query.house_id = houseId;
      if (eventId !== "") query.event_id = eventId;
      if (method) query.method = method;

      const { data } = await client.GET("/v1/reports/attendance", {
        params: { query: query as never },
      });
      const body = data as unknown as { data?: AttendanceResult } | undefined;
      return body?.data ?? { summary: { events: 0, records: 0 }, per_house: [], events: [] };
    },
  });

  function resetFilters() {
    setHouseId("");
    setCourse("");
    setYearLevel("");
    setEventId("");
    setMethod("");
    setDateFrom(`${THIS_YEAR}-01-01`);
    setDateTo(`${THIS_YEAR}-12-31`);
  }

  const hasFilters =
    houseId !== "" ||
    Boolean(course) ||
    yearLevel !== "" ||
    eventId !== "" ||
    method !== "" ||
    dateFrom !== `${THIS_YEAR}-01-01` ||
    dateTo !== `${THIS_YEAR}-12-31`;

  // Refresh follows whichever tab is on screen; the other panel is disabled.
  const activeQuery = tab === "membership" ? membershipQuery : attendanceQuery;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Reports"
        description="Membership and attendance summaries. Figures are aggregated by the reports API — never recalculated in the browser."
        actions={
          <>
            <IconButton
              label="Refresh report"
              icon={RefreshCw}
              busy={activeQuery.isFetching}
              onClick={() => activeQuery.refetch()}
            />
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print
            </Button>
          </>
        }
      />

      <div
        role="tablist"
        aria-label="Report type"
        className="inline-flex w-fit rounded-full border border-border bg-card p-1 print:hidden"
      >
        {TABS.map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            id={`report-tab-${value}`}
            aria-controls={`report-panel-${value}`}
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={cn(
              "rounded-lg px-4 py-1.5 text-sm font-medium capitalize transition-colors duration-200 ease-quint",
              tab === value
                ? "bg-primary text-primary-foreground shadow-elev-1"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {value}
          </button>
        ))}
      </div>

      {user?.role === "admin" && <AiSummaryPanel key={tab} kind={tab} />}

      {/* ── Filters ───────────────────────────────────────────────────── */}
      <div className="space-y-3 print:hidden">
        <FilterBar label="Report filters" onClear={resetFilters} clearDisabled={!hasFilters}>
          {tab === "attendance" && (
            <>
              <label className="inline-flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
                From
                <input
                  type="date"
                  value={dateFrom}
                  max={dateTo}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className={FILTER_CLASS}
                />
              </label>
              <label className="inline-flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
                To
                <input
                  type="date"
                  value={dateTo}
                  min={dateFrom}
                  onChange={(e) => setDateTo(e.target.value)}
                  className={FILTER_CLASS}
                />
              </label>
            </>
          )}

          {!isOfficer && (
            <label className="inline-flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
              House
              <select
                value={houseId}
                onChange={(e) => setHouseId(e.target.value === "" ? "" : Number(e.target.value))}
                className={FILTER_CLASS}
              >
                <option value="">All houses</option>
                {housesQuery.data?.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {tab === "membership" && (
            <>
              <label className="inline-flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
                Course
                <input
                  type="text"
                  placeholder="Any course"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  className={FILTER_CLASS}
                />
              </label>
              <label className="inline-flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
                Year
                <select
                  value={yearLevel}
                  onChange={(e) => setYearLevel(e.target.value)}
                  className={FILTER_CLASS}
                >
                  <option value="">Any year</option>
                  {[1, 2, 3, 4, 5, 6, 7].map((y) => (
                    <option key={y} value={y}>
                      Year {y}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}

          {tab === "attendance" && (
            <label className="inline-flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
              Event
              <select
                value={eventId}
                onChange={(e) => setEventId(e.target.value === "" ? "" : Number(e.target.value))}
                className={FILTER_CLASS}
              >
                <option value="">All events</option>
                {eventsQuery.data?.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        </FilterBar>

        {tab === "attendance" && (
          <Segmented
            label="Filter by capture method"
            options={METHOD_OPTIONS}
            value={method}
            onChange={setMethod}
          />
        )}
      </div>

      {tab === "membership" && (
        <div
          role="tabpanel"
          id="report-panel-membership"
          aria-labelledby="report-tab-membership"
          className="space-y-5"
        >
          <DataState
            query={membershipQuery}
            empty={(d) => d.houses.length === 0}
            emptyHint="No active members match these filters."
            render={(result) => {
              const maxMembers = Math.max(1, ...result.houses.map((row) => row.members));

              return (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <p className="text-[13px] font-semibold text-ink-subtle">
                      Active membership
                    </p>
                    <div className="flex items-center gap-3 print:hidden">
                      <ExportButton
                        filename="membership-by-house-page.csv"
                        label="Export houses"
                        rows={result.houses}
                        columns={[
                          { header: "House", value: (row) => row.name },
                          { header: "Members", value: (row) => row.members },
                        ]}
                      />
                      <div className="text-right">
                        <StatValue
                          value={result.total}
                          className="text-[2rem] font-medium tracking-[-0.03em]"
                        />
                        <p className="text-xs text-muted-foreground">active members</p>
                      </div>
                    </div>
                  </div>

                  <TableShell>
                    <Table>
                      <caption className="sr-only">Active members per house.</caption>
                      <thead>
                        <tr>
                          <Th>House</Th>
                          <Th className="text-right">Members</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.houses.map((row) => (
                          <Tr key={row.house_id}>
                            <Td>
                              <div className="flex items-center gap-3">
                                <HouseBadge name={row.name} />
                                <span
                                  aria-hidden="true"
                                  className="hidden h-3 flex-1 overflow-hidden rounded-sm bg-surface-3 sm:block"
                                >
                                  <span
                                    className="block h-full rounded-full"
                                    style={{
                                      width: `${Math.round((row.members / maxMembers) * 100)}%`,
                                      backgroundColor: houseBrand(row.name)?.colorVar ?? "var(--primary)",
                                    }}
                                  />
                                </span>
                              </div>
                            </Td>
                            <Td className="tabular text-right font-medium">{row.members}</Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  </TableShell>

                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[13px] font-semibold text-ink-subtle">
                        Membership by course &amp; year level
                      </p>
                      <ExportButton
                        filename="membership-by-course-year-page.csv"
                        label="Export breakdown"
                        rows={result.byCourseYear}
                        columns={[
                          { header: "Course", value: (row) => row.course },
                          { header: "Year level", value: (row) => row.year_level },
                          { header: "Members", value: (row) => row.members },
                        ]}
                        className="print:hidden"
                      />
                    </div>
                    {result.byCourseYear.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No breakdown for these filters.
                      </p>
                    ) : (
                      <TableShell>
                        <Table>
                          <caption className="sr-only">
                            Active members grouped by course and year level.
                          </caption>
                          <thead>
                            <tr>
                              <Th>Course</Th>
                              <Th className="text-right">Year</Th>
                              <Th className="text-right">Members</Th>
                            </tr>
                          </thead>
                          <tbody>
                            {result.byCourseYear.map((row) => (
                              <Tr key={`${row.course}-${row.year_level}`}>
                                <Td>{row.course}</Td>
                                <Td className="tabular text-right">{row.year_level}</Td>
                                <Td className="tabular text-right font-medium">{row.members}</Td>
                              </Tr>
                            ))}
                          </tbody>
                        </Table>
                      </TableShell>
                    )}
                  </div>
                </>
              );
            }}
          />
        </div>
      )}

      {tab === "attendance" && (
        <div
          role="tabpanel"
          id="report-panel-attendance"
          aria-labelledby="report-tab-attendance"
          className="space-y-5"
        >
          <DataState
            query={attendanceQuery}
            empty={(d) => d.per_house.length === 0 && d.events.length === 0}
            emptyHint="No attendance was recorded inside this range."
            render={(report) => {
              const maxCheckIns = Math.max(1, ...report.per_house.map((row) => row.records));

              return (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Surface tone="sunken" padding="sm">
                      <p className="text-[13px] font-semibold text-ink-subtle">
                        Events
                      </p>
                      <StatValue
                        value={report.summary.events}
                        className="mt-1 block text-[1.75rem] font-medium tracking-[-0.03em]"
                      />
                    </Surface>
                    <Surface tone="sunken" padding="sm">
                      <p className="text-[13px] font-semibold text-ink-subtle">
                        Check-ins
                      </p>
                      <StatValue
                        value={report.summary.records}
                        className="mt-1 block text-[1.75rem] font-medium tracking-[-0.03em]"
                      />
                    </Surface>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13px] font-semibold text-ink-subtle">
                      Check-ins per house
                    </p>
                    <ExportButton
                      filename="attendance-by-event-house-page.csv"
                      label="Export"
                      className="print:hidden"
                      rows={report.events.flatMap((event) =>
                        event.houses.map((house) => ({
                          event: event.title,
                          starts_at: event.starts_at,
                          ...house,
                        })),
                      )}
                      columns={[
                        { header: "Event", value: (row) => row.event },
                        { header: "Starts at", value: (row) => row.starts_at },
                        { header: "House", value: (row) => row.name },
                        { header: "Present", value: (row) => row.present },
                        { header: "Expected", value: (row) => row.expected_members },
                        { header: "Rate %", value: (row) => row.attendance_rate_pct },
                      ]}
                    />
                  </div>

                  <TableShell>
                    <Table>
                      <caption className="sr-only">Total attendance check-ins per house.</caption>
                      <thead>
                        <tr>
                          <Th>House</Th>
                          <Th className="text-right">Check-ins</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.per_house.map((row) => (
                          <Tr key={row.house_id}>
                            <Td>
                              <div className="flex items-center gap-3">
                                <HouseBadge name={row.name} />
                                <span
                                  aria-hidden="true"
                                  className="hidden h-3 flex-1 overflow-hidden rounded-sm bg-surface-3 sm:block"
                                >
                                  <span
                                    className="block h-full rounded-full"
                                    style={{
                                      width: `${Math.round((row.records / maxCheckIns) * 100)}%`,
                                      backgroundColor: houseBrand(row.name)?.colorVar ?? "var(--primary)",
                                    }}
                                  />
                                </span>
                              </div>
                            </Td>
                            <Td className="tabular text-right font-medium">{row.records}</Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  </TableShell>

                  <div className="space-y-5">
                    {report.events.map((event) => (
                      <Surface key={event.event_id} padding="sm" className="space-y-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h2 className="text-[0.95rem] font-medium tracking-[-0.01em]">
                            {event.title}
                          </h2>
                          <p className="text-xs text-muted-foreground">
                            {formatDate(event.starts_at)} · {formatTime(event.starts_at)} ·{" "}
                            <span className="tabular">{event.records}</span> records
                          </p>
                        </div>

                        <TableShell className="shadow-none">
                          <Table>
                            <caption className="sr-only">
                              Attendance rate per house for {event.title}.
                            </caption>
                            <thead>
                              <tr>
                                <Th>House</Th>
                                <Th className="text-right">Present</Th>
                                <Th className="text-right">Expected</Th>
                                <Th className="text-right">Rate</Th>
                              </tr>
                            </thead>
                            <tbody>
                              {event.houses.map((house) => (
                                <Tr key={house.house_id}>
                                  <Td>
                                    <div className="flex items-center gap-3">
                                      <HouseBadge name={house.name} />
                                      <span
                                        aria-hidden="true"
                                        className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-surface-3 sm:block"
                                      >
                                        <span
                                          className="block h-full rounded-full bg-primary"
                                          style={{
                                            width: `${Math.min(100, Math.max(0, house.attendance_rate_pct ?? 0))}%`,
                                          }}
                                        />
                                      </span>
                                    </div>
                                  </Td>
                                  <Td className="tabular text-right">{house.present}</Td>
                                  <Td className="tabular text-right">{house.expected_members}</Td>
                                  <Td className="tabular text-right font-medium">
                                    {house.attendance_rate_pct !== null
                                      ? `${house.attendance_rate_pct}%`
                                      : "—"}
                                  </Td>
                                </Tr>
                              ))}
                            </tbody>
                          </Table>
                        </TableShell>
                      </Surface>
                    ))}
                  </div>
                </>
              );
            }}
          />
        </div>
      )}
    </div>
  );
}
