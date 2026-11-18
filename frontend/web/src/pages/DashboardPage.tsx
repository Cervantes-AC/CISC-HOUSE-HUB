import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  CalendarDays,
  ClipboardList,
  Megaphone,
  QrCode,
  RefreshCw,
  Trophy,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { client } from "@/api/client";
import { DataState } from "@/components/ui/DataState";
import { HouseMark } from "@/components/ui/HouseMark";
import { HouseRibbon } from "@/components/ui/HouseRibbon";
import { IconButton } from "@/components/ui/IconButton";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatValue } from "@/components/ui/StatValue";
import { Surface } from "@/components/ui/Surface";
import { useAuth } from "@/features/auth/AuthContext";
import { useNotificationSummary } from "@/features/notifications/api";
import { houseBrand } from "@/lib/branding";
import { formatDay, formatLongDate, formatMonth, formatRelative, formatTime } from "@/lib/format";
import { canViewReports, canViewStudents, roleLabel } from "@/lib/roles";
import { cn } from "@/lib/utils";

/** RankingController rows: {rank, house_id, name, total_points}. */
interface RankingRow {
  rank: number;
  house_id: number;
  name: string;
  total_points: number;
}

interface EventRow {
  id: number;
  title: string;
  venue_name: string | null;
  starts_at: string | null;
  status: string;
  houses?: { id: number; name: string }[];
}

/** AnnouncementResource: the feed is audience-filtered server-side. */
interface AnnouncementRow {
  id: number;
  title: string;
  body: string | null;
  is_pinned: boolean;
  published_at: string | null;
  house?: { id: number; name: string } | null;
}

/** Modules every authenticated role may open (all have `viewAny` = true). */
const QUICK_ACTIONS = [
  { to: "/events", label: "Events", icon: CalendarDays },
  { to: "/attendance", label: "Attendance", icon: ClipboardList },
  { to: "/rankings", label: "Rankings", icon: Trophy },
  { to: "/announcements", label: "Announcements", icon: Megaphone },
];

/** QR self check-in is student-only, mirroring AttendancePolicy::checkIn. */
const STUDENT_ACTION = { to: "/check-in", label: "Check in", icon: QrCode };

const STUDENTS_ACTION = { to: "/students", label: "Students", icon: Users };

function QuickAction({ action }: { action: { to: string; label: string; icon: typeof Users } }) {
  return (
    <Link
      to={action.to}
      className="group inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground shadow-elev-1 transition-colors duration-200 ease-quint hover:border-primary/40 hover:bg-accent"
    >
      <action.icon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
      {action.label}
    </Link>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const role = user?.role ?? "";
  const queryClient = useQueryClient();

  const rankingsQuery = useQuery({
    queryKey: ["rankings"],
    queryFn: async (): Promise<RankingRow[]> => {
      const { data } = await client.GET("/v1/rankings");
      return (data as { data?: RankingRow[] } | undefined)?.data ?? [];
    },
  });

  const notificationsQuery = useNotificationSummary();

  const eventsQuery = useQuery({
    queryKey: ["events", "upcoming"],
    queryFn: async (): Promise<EventRow[]> => {
      const { data } = await client.GET("/v1/events", {
        // Scramble doesn't emit query params for resource-index routes; cast to bypass.
        params: { query: { from: new Date().toISOString(), per_page: 10 } as never },
      });
      const rows = (data as { data?: EventRow[] } | undefined)?.data ?? [];

      // The API filters by date; the status filter keeps drafts and cancelled
      // events out of a "what's next" list.
      return rows
        .filter((event) => event.status === "scheduled" || event.status === "ongoing")
        .sort((a, b) => (a.starts_at ?? "").localeCompare(b.starts_at ?? ""))
        .slice(0, 4);
    },
  });

  const announcementsQuery = useQuery({
    queryKey: ["announcements", "dashboard"],
    queryFn: async (): Promise<AnnouncementRow[]> => {
      const { data } = await client.GET("/v1/announcements", {
        params: { query: { per_page: 3 } as never },
      });
      return (data as { data?: AnnouncementRow[] } | undefined)?.data ?? [];
    },
  });

  const studentsQuery = useQuery({
    queryKey: ["students", "count"],
    enabled: canViewStudents(role),
    queryFn: async (): Promise<number> => {
      const { data } = await client.GET("/v1/students", {
        params: { query: { per_page: 1 } as never },
      });
      return (data as { meta?: { total?: number } } | undefined)?.meta?.total ?? 0;
    },
  });

  // Staff-only aggregates (the reports endpoints require the viewReports gate).
  const membershipQuery = useQuery({
    queryKey: ["reports", "membership", "dashboard"],
    enabled: canViewReports(role),
    queryFn: async () => {
      const { data } = await client.GET("/v1/reports/membership", {
        params: { query: { per_page: 1 } as never },
      });
      const meta = (
        data as unknown as {
          meta?: { total?: number; houses?: { house_id: number; name: string; members: number }[] };
        }
      )?.meta;
      return { total: meta?.total ?? 0, houses: meta?.houses ?? [] };
    },
  });

  const attendanceReportQuery = useQuery({
    queryKey: ["reports", "attendance", "dashboard"],
    enabled: canViewReports(role),
    queryFn: async () => {
      const { data } = await client.GET("/v1/reports/attendance", {
        params: { query: {} as never },
      });
      // ApiResponse::ok wraps the report body in `data`.
      const body = (
        data as unknown as {
          data?: {
            summary?: { events: number; records: number };
            events?: {
              event_id: number;
              title: string;
              records: number;
              distinct_students: number;
            }[];
          };
        }
      )?.data;
      return {
        summary: body?.summary ?? { events: 0, records: 0 },
        events: (body?.events ?? []).slice(0, 4),
      };
    },
  });

  // Pending self-registrations awaiting approval (D-08) — admin only.
  const pendingQuery = useQuery({
    queryKey: ["users", "pending-count"],
    enabled: role === "admin",
    queryFn: async (): Promise<number> => {
      const { data } = await client.GET("/v1/users", {
        params: { query: { account_status: "pending", per_page: 1 } as never },
      });
      return (data as { meta?: { total?: number } } | undefined)?.meta?.total ?? 0;
    },
  });

  const rankings = rankingsQuery.data ?? [];
  const leader = rankings[0];
  const leaderBrand = leader ? houseBrand(leader.name) : null;
  const totalPoints = rankings.reduce((sum, row) => sum + row.total_points, 0);
  const notifications = notificationsQuery.data;

  // The tiles read from six endpoints; a manual refresh must cover all of them,
  // otherwise a stale figure sits beside a fresh one.
  const dashboardQueries = [
    rankingsQuery,
    eventsQuery,
    announcementsQuery,
    studentsQuery,
    membershipQuery,
    attendanceReportQuery,
    pendingQuery,
    notificationsQuery,
  ];
  const isRefreshing = dashboardQueries.some((query) => query.isFetching);

  return (
    <div className="space-y-6">
      {/* ── Page heading ──────────────────────────────────────────────── */}
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <SectionLabel>{formatLongDate(new Date().toISOString())}</SectionLabel>
          <h1 className="mt-3 text-[2rem] font-medium leading-[1.06] tracking-[-0.03em] sm:text-[2.55rem]">
            Dashboard
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Welcome, {user?.full_name ?? "there"}
            {user ? ` · ${roleLabel(user.role)}` : null}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <nav aria-label="Quick actions" className="flex flex-wrap gap-2">
            {role === "student" && <QuickAction action={STUDENT_ACTION} />}
            {QUICK_ACTIONS.map((action) => (
              <QuickAction key={action.to} action={action} />
            ))}
            {canViewStudents(role) && <QuickAction action={STUDENTS_ACTION} />}
          </nav>
          <IconButton
            label="Refresh dashboard"
            icon={RefreshCw}
            busy={isRefreshing}
            onClick={() => queryClient.invalidateQueries()}
          />
        </div>
      </header>

      {/* ── Leader + headline numbers ─────────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1.95fr)]">
        {/* The banner belongs to whoever is leading: it is painted in that
            house's paper tint and carries that house's rule down its edge, so
            the card answers "which house?" before the name is read. With no
            standings yet it falls back to a neutral card. */}
        <section
          className={cn(
            "relative isolate flex flex-col justify-between overflow-hidden rounded-hero border p-6 shadow-elev-2 sm:p-7",
            leaderBrand
              ? `${leaderBrand.lineClass} ${leaderBrand.washClass}`
              : "border-border bg-card",
          )}
        >
          {leaderBrand && (
            <span
              aria-hidden="true"
              className="absolute inset-y-6 left-0 w-1 rounded-r-full"
              style={{ backgroundColor: leaderBrand.colorVar }}
            />
          )}
          <HouseRibbon className="absolute inset-x-0 top-0" />

          <div className="relative">
            <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-subtle">
              <Trophy className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
              Current leader
            </p>

            {rankingsQuery.isPending && (
              <div className="mt-6 flex items-center gap-4">
                <Skeleton className="h-16 w-16 rounded-xl" />
                <div className="space-y-2">
                  <Skeleton className="h-5 w-28" />
                  <Skeleton className="h-4 w-20" />
                </div>
              </div>
            )}

            {rankingsQuery.isError && (
              <p className="mt-6 text-sm text-muted-foreground">
                Standings are unavailable right now. Try again from the rankings page.
              </p>
            )}

            {rankingsQuery.isSuccess && !leader && (
              <p className="mt-6 text-sm text-muted-foreground">No points have been awarded yet.</p>
            )}

            {leader && (
              <div className="mt-5 flex items-center gap-4">
                {leaderBrand ? (
                  <HouseMark slug={leaderBrand.slug} className="h-20 w-20" />
                ) : (
                  <span
                    aria-hidden="true"
                    className="h-16 w-16 shrink-0 rounded-xl bg-surface-3 ring-1 ring-border"
                  />
                )}
                <div className="min-w-0">
                  <p className="truncate text-[1.6rem] font-medium leading-tight tracking-[-0.02em]">
                    {leader.name} House
                  </p>
                  <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-subtle">
                    Rank {leader.rank} of {rankings.length}
                  </p>
                </div>
              </div>
            )}
          </div>

          {leader && (
            <div className="relative mt-8 flex items-end justify-between gap-4">
              <div>
                <p className="text-[2.75rem] font-medium leading-none tracking-[-0.03em]">
                  <StatValue value={leader.total_points} />
                </p>
                <p className="mt-2 text-xs text-muted-foreground">points from approved awards</p>
              </div>
              <Link
                to="/rankings"
                className="group inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium shadow-elev-1 transition-colors duration-200 ease-quint hover:border-primary/40 hover:bg-accent"
              >
                Rankings
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-200 ease-quint group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          )}
        </section>

        <div
          className={cn(
            "grid gap-px overflow-hidden rounded-hero border border-border bg-border",
            canViewStudents(role) ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-3",
          )}
        >
          <StatTile
            label="Points awarded"
            hint="Sum of every house total"
            pending={rankingsQuery.isPending}
            error={rankingsQuery.isError}
            value={totalPoints}
          />
          <StatTile
            label="Houses competing"
            hint="Ranked on the point ledger"
            pending={rankingsQuery.isPending}
            error={rankingsQuery.isError}
            value={rankings.length}
          />
          <StatTile
            label="Unread notifications"
            hint="Your inbox"
            pending={notificationsQuery.isPending}
            error={notificationsQuery.isError}
            value={notifications?.unread ?? 0}
          />
          {canViewStudents(role) && (
            <StatTile
              label="Students on record"
              hint="Active and inactive"
              pending={studentsQuery.isPending}
              error={studentsQuery.isError}
              value={studentsQuery.data ?? 0}
            />
          )}
        </div>
      </div>

      {/* ── Standings + upcoming events ───────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Surface className="lg:col-span-2" padding="md">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-[0.95rem] font-medium tracking-[-0.01em]">House standings</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Totals come from the point ledger, not from hand-edited numbers.
              </p>
            </div>
            <Link
              to="/rankings"
              className="text-xs font-medium text-primary underline-offset-4 hover:underline"
            >
              Full rankings
            </Link>
          </div>

          <DataState
            query={{ ...rankingsQuery, data: rankingsQuery.data }}
            empty={(rows) => rows.length === 0}
            render={(rows) => <StandingsChart rows={rows} />}
          />
        </Surface>

        <Surface padding="md">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[0.95rem] font-medium tracking-[-0.01em]">What&apos;s next</h2>
            <Link
              to="/events"
              className="text-xs font-medium text-primary underline-offset-4 hover:underline"
            >
              All events
            </Link>
          </div>

          <DataState
            query={eventsQuery}
            empty={(rows) => rows.length === 0}
            emptyHint="Nothing scheduled yet. New events appear here once they are published."
            render={(rows) => (
              <ul className="mt-4 divide-y divide-border">
                {rows.map((event) => (
                  <li key={event.id} className="flex gap-3.5 py-3.5 first:pt-0 last:pb-0">
                    <div className="flex w-11 shrink-0 flex-col items-center justify-center rounded-lg border border-border bg-surface-2 py-1.5">
                      <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-subtle">
                        {formatMonth(event.starts_at)}
                      </span>
                      <span className="text-base font-medium leading-tight">
                        {formatDay(event.starts_at)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{event.title}</p>
                      <p className="mt-1 truncate text-xs text-muted-foreground">
                        {formatTime(event.starts_at)}
                        {event.venue_name ? ` · ${event.venue_name}` : null}
                      </p>
                      {event.houses && event.houses.length > 0 && (
                        <div className="mt-2 flex items-center gap-1.5">
                          {event.houses.slice(0, 3).map((house) => {
                            const brand = houseBrand(house.name);
                            return (
                              <span
                                key={house.id}
                                aria-hidden="true"
                                className="h-2 w-2 rounded-full"
                                style={{
                                  backgroundColor: brand?.colorVar ?? "var(--primary)",
                                }}
                              />
                            );
                          })}
                          <span className="sr-only">
                            {event.houses.map((house) => `${house.name} House`).join(", ")}
                          </span>
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          />
        </Surface>
      </div>

      {/* ── Staff aggregates: membership, attendance, pending approvals ── */}
      {canViewReports(role) && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Surface padding="md" className="lg:col-span-2">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-[0.95rem] font-medium tracking-[-0.01em]">
                  Active members by house
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Students with an open assignment, from the membership report.
                </p>
              </div>
              {role === "admin" && (
                <Link
                  to="/users"
                  className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium shadow-elev-1 hover:border-primary/40 hover:bg-accent"
                >
                  Pending approvals:{" "}
                  <span className="tabular font-medium">
                    {pendingQuery.isPending
                      ? "…"
                      : pendingQuery.isError
                        ? "—"
                        : (pendingQuery.data ?? 0)}
                  </span>
                </Link>
              )}
            </div>

            <DataState
              query={membershipQuery}
              empty={(d) => d.houses.length === 0}
              emptyHint="Assign active students to houses to see the distribution."
              skeleton={<Skeleton className="mt-4 h-40 w-full" />}
              render={(d) => {
                const max = Math.max(1, ...d.houses.map((h) => h.members));
                return (
                  <div className="mt-4 space-y-3">
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                      {d.total} active {d.total === 1 ? "member" : "members"}
                    </p>
                    <ul className="space-y-2.5">
                      {d.houses.map((house) => {
                        const accent = houseBrand(house.name)?.colorVar ?? "var(--primary)";
                        return (
                          <li key={house.house_id} className="flex items-center gap-3">
                            <span
                              aria-hidden="true"
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: accent }}
                            />
                            <span className="w-28 shrink-0 truncate text-sm font-medium">
                              {house.name} House
                            </span>
                            <span
                              aria-hidden="true"
                              className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3"
                            >
                              <span
                                className="block h-full rounded-full"
                                style={{
                                  width: `${Math.round((house.members / max) * 100)}%`,
                                  backgroundColor: accent,
                                }}
                              />
                            </span>
                            <span className="w-10 shrink-0 text-right text-sm font-medium tabular">
                              {house.members}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              }}
            />
          </Surface>

          <Surface padding="md">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[0.95rem] font-medium tracking-[-0.01em]">Recent attendance</h2>
              <Link
                to="/reports"
                className="text-xs font-medium text-primary underline-offset-4 hover:underline"
              >
                Reports
              </Link>
            </div>

            <DataState
              query={attendanceReportQuery}
              empty={(d) => d.events.length === 0}
              emptyHint="No check-ins were recorded in the last 30 days."
              skeleton={<Skeleton className="mt-4 h-32 w-full" />}
              render={(d) => (
                <div className="mt-4 space-y-3">
                  <p className="text-sm text-muted-foreground">
                    <span className="tabular font-medium text-foreground">{d.summary.records}</span>{" "}
                    check-ins across{" "}
                    <span className="tabular font-medium text-foreground">{d.summary.events}</span>{" "}
                    {d.summary.events === 1 ? "event" : "events"} in the last 30 days.
                  </p>
                  <ul className="space-y-2">
                    {d.events.map((event) => (
                      <li
                        key={event.event_id}
                        className="flex items-center justify-between gap-2 border-t border-border pt-2 text-sm first:border-t-0 first:pt-0"
                      >
                        <span className="truncate">{event.title}</span>
                        <span className="shrink-0 text-right text-xs text-muted-foreground">
                          <span className="tabular font-medium text-foreground">
                            {event.records}
                          </span>{" "}
                          check-ins
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            />
          </Surface>
        </div>
      )}

      {/* ── Announcements + notification feed ────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Surface padding="md">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-[0.95rem] font-medium tracking-[-0.01em]">
                Recent announcements
              </h2>
            </div>
            <Link
              to="/announcements"
              className="text-xs font-medium text-primary underline-offset-4 hover:underline"
            >
              All announcements
            </Link>
          </div>

          <DataState
            query={announcementsQuery}
            empty={(rows) => rows.length === 0}
            emptyHint="Nothing has been published to your audience yet."
            skeleton={<Skeleton className="mt-4 h-24 w-full" />}
            render={(rows) => (
              <ul className="mt-4 space-y-3">
                {rows.map((announcement) => (
                  <li
                    key={announcement.id}
                    className="border-b border-border pb-3 last:border-b-0 last:pb-0"
                  >
                    <p className="text-sm font-medium">{announcement.title}</p>
                    {announcement.body && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {announcement.body}
                      </p>
                    )}
                    <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
                      {announcement.house ? `${announcement.house.name} House` : "All houses"}
                      {announcement.is_pinned ? " · Pinned" : null}
                      {announcement.published_at
                        ? ` · ${formatRelative(announcement.published_at)}`
                        : null}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          />
        </Surface>

        {/* ── Notification feed ─────────────────────────────────────────── */}
        <Surface padding="md">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-[0.95rem] font-medium tracking-[-0.01em]">
                Recent notifications
              </h2>
            </div>
            <Link
              to="/notifications"
              className="text-xs font-medium text-primary underline-offset-4 hover:underline"
            >
              Open inbox
            </Link>
          </div>

          <DataState
            query={notificationsQuery}
            empty={(data) => data.rows.length === 0}
            render={(data) => (
              <ul className="mt-4 divide-y divide-border">
                {data.rows.map((notification) => (
                  <li
                    key={notification.id}
                    className="flex items-start gap-2.5 py-3 first:pt-0 last:pb-0"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full",
                        notification.is_read ? "bg-line-strong" : "bg-primary",
                      )}
                    />
                    <div className="min-w-0">
                      <p
                        className={cn(
                          "truncate text-sm",
                          notification.is_read ? "text-muted-foreground" : "font-medium",
                        )}
                      >
                        {notification.title}
                      </p>
                      {notification.body && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                          {notification.body}
                        </p>
                      )}
                      <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
                        {formatRelative(notification.scheduled_for ?? notification.created_at)}
                        {notification.is_read ? null : " · Unread"}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          />
        </Surface>
      </div>
    </div>
  );
}

function StatTile({
  label,
  hint,
  value,
  pending,
  error,
}: {
  label: string;
  hint: string;
  value: number;
  pending: boolean;
  error?: boolean;
}) {
  return (
    <div className="bg-card p-5">
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">{label}</p>
      {pending ? (
        <Skeleton className="mt-3 h-8 w-16" />
      ) : error ? (
        // A failed request must not print "0" — that is a number the user would
        // read as fact. The dash says "we don't know" instead.
        <p className="mt-2.5 text-[2rem] font-medium leading-none tracking-[-0.03em] text-ink-subtle">
          <span className="sr-only">Unavailable</span>
          <span aria-hidden="true">—</span>
        </p>
      ) : (
        <p className="mt-2.5 text-[2rem] font-medium leading-none tracking-[-0.03em]">
          <StatValue value={value} />
        </p>
      )}
      <p className="mt-1 text-xs text-muted-foreground">{error ? "Unavailable right now" : hint}</p>
    </div>
  );
}

function StandingsChart({ rows }: { rows: RankingRow[] }) {
  const chartData = rows.map((row) => ({
    name: row.name,
    points: row.total_points,
    color: houseBrand(row.name)?.colorVar ?? "var(--primary)",
  }));

  const maxPoints = Math.max(1, ...rows.map((row) => row.total_points));

  return (
    <div className="mt-4">
      <figure>
        {/* Decorative: the same numbers are printed in the list below and in
            the sr-only figcaption. Recharts' accessibility layer would add a
            focusable, aria-hidden wrapper — an axe `aria-hidden-focus` hit. */}
        <div aria-hidden="true" className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              accessibilityLayer={false}
              data={chartData}
              margin={{ top: 8, right: 8, bottom: 0, left: -12 }}
            >
              <CartesianGrid
                vertical={false}
                stroke="var(--line-strong)"
                strokeOpacity={0.35}
                strokeDasharray="3 5"
              />
              <XAxis
                dataKey="name"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
                width={44}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              />
              <Tooltip
                cursor={{ fill: "var(--surface-2)" }}
                contentStyle={{
                  borderRadius: 14,
                  border: "1px solid var(--border)",
                  background: "var(--card)",
                  boxShadow: "var(--elev-3)",
                  fontSize: 12,
                  color: "var(--foreground)",
                }}
                formatter={(value) => [`${Number(value ?? 0)} points`, "Total"]}
              />
              <Bar dataKey="points" radius={[5, 5, 0, 0]} maxBarSize={64}>
                {chartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <figcaption className="sr-only">
          Total points by house:{" "}
          {chartData.map((entry) => `${entry.name} ${entry.points}`).join(", ")}.
        </figcaption>
      </figure>

      <ul className="mt-4 space-y-2.5">
        {rows.map((row) => {
          const brand = houseBrand(row.name);
          const accent = brand?.colorVar ?? "var(--primary)";

          return (
            <li key={row.house_id} className="flex items-center gap-3">
              <span className="w-4 shrink-0 font-mono text-xs text-ink-subtle">{row.rank}</span>
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: accent }}
              />
              <span className="w-24 shrink-0 truncate text-sm font-medium">{row.name} House</span>
              <span
                aria-hidden="true"
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3"
              >
                <span
                  className="block h-full rounded-full transition-[width] duration-700 ease-quint"
                  style={{
                    width: `${Math.round((row.total_points / maxPoints) * 100)}%`,
                    backgroundColor: accent,
                  }}
                />
              </span>
              <span className="w-12 shrink-0 text-right text-sm font-medium tabular">
                {row.total_points}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
