import type { ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { client } from "@/api/client";
import { HouseStandards } from "@/components/HouseStandards";
import { DataState } from "@/components/ui/DataState";
import { HouseBadge } from "@/components/ui/HouseBadge";
import { IconButton } from "@/components/ui/IconButton";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthContext";
import { useNotificationSummary } from "@/features/notifications/api";
import type { RankingRow } from "@/lib/api-types";
import { houseBrand } from "@/lib/branding";
import { formatDay, formatMonth, formatRelative, formatTime } from "@/lib/format";
import { canViewReports } from "@/lib/roles";
import { standingsHeadline } from "@/lib/standings";
import { cn } from "@/lib/utils";

interface EventRow {
  id: number;
  title: string;
  venue_name: string | null;
  starts_at: string | null;
  ends_at: string | null;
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

interface LedgerRow {
  id: number;
  points: number;
  remarks: string | null;
  awarded_at: string | null;
  voided_at: string | null;
  house?: { id: number; name: string } | null;
}

interface MembershipSummary {
  houses: { house_id: number; name: string; members: number }[];
}

interface TurnoutReport {
  summary: { events: number; records: number };
  per_house: { house_id: number; name: string; records: number }[];
}

/** Events matching a filter. A failed load must not read as "none". */
async function fetchEvents(query: Record<string, unknown>): Promise<EventRow[]> {
  const { data, error } = await client.GET("/v1/events", {
    // Scramble doesn't emit query params for resource-index routes; cast to bypass.
    params: { query: query as never },
  });
  if (error) throw new Error("Events could not be loaded.");
  return (data as { data?: EventRow[] } | undefined)?.data ?? [];
}

const linkClass = "text-sm font-semibold text-primary underline-offset-4 hover:underline";
const buttonLink =
  "inline-flex min-h-10 items-center rounded-lg px-4 text-sm font-semibold transition-colors";

function Panel({
  title,
  link,
  children,
}: {
  title: string;
  link?: { to: string; label: string };
  children: ReactNode;
}) {
  const id = `panel-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  return (
    <section aria-labelledby={id} className="rounded-panel border border-border bg-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-5 py-3">
        <h2 id={id} className="text-[1.1875rem]">
          {title}
        </h2>
        {link && (
          <Link to={link.to} className={linkClass}>
            {link.label}
          </Link>
        )}
      </div>
      <div className="px-5 py-3">{children}</div>
    </section>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const role = user?.role ?? "";
  const seesReports = canViewReports(role);
  const queryClient = useQueryClient();

  const rankingsQuery = useQuery({
    queryKey: ["rankings"],
    queryFn: async (): Promise<RankingRow[]> => {
      const { data, error } = await client.GET("/v1/rankings");
      if (error) throw new Error("The standings could not be loaded.");
      return (data as { data?: RankingRow[] } | undefined)?.data ?? [];
    },
  });

  const liveQuery = useQuery({
    queryKey: ["events", "live"],
    queryFn: () => fetchEvents({ status: "ongoing", per_page: 3 }),
  });
  const live = liveQuery.data?.[0];

  const liveCountQuery = useQuery({
    // Its own key: the Attendance page caches the per-house rows for this event.
    queryKey: ["attendance", "summary", live?.id, "total"],
    enabled: live !== undefined,
    queryFn: async (): Promise<number | null> => {
      const { data, error } = await client.GET("/v1/events/{event}/attendance/summary", {
        params: { path: { event: live!.id } },
      });
      if (error) return null;
      return (data as unknown as { data?: { total: number } } | undefined)?.data?.total ?? null;
    },
  });

  const upcomingQuery = useQuery({
    queryKey: ["events", "upcoming"],
    // The API lists the latest start first, so ask for a full page to reach the soonest.
    queryFn: async () =>
      (await fetchEvents({ from: new Date().toISOString(), per_page: 100 }))
        .filter((event) => event.status === "scheduled")
        .sort((a, b) => (a.starts_at ?? "").localeCompare(b.starts_at ?? ""))
        .slice(0, 4),
  });

  const ledgerQuery = useQuery({
    queryKey: ["point-awards", "recent"],
    queryFn: async (): Promise<LedgerRow[]> => {
      const { data, error } = await client.GET("/v1/point-awards", {
        params: { query: { per_page: 5 } as never },
      });
      if (error) throw new Error("Point entries could not be loaded.");
      return (data as unknown as { data?: LedgerRow[] } | undefined)?.data ?? [];
    },
  });

  const announcementsQuery = useQuery({
    queryKey: ["announcements", "dashboard"],
    queryFn: async (): Promise<AnnouncementRow[]> => {
      const { data, error } = await client.GET("/v1/announcements", {
        params: { query: { per_page: 3 } as never },
      });
      if (error) throw new Error("Announcements could not be loaded.");
      return (data as { data?: AnnouncementRow[] } | undefined)?.data ?? [];
    },
  });

  const notificationsQuery = useNotificationSummary();

  // Staff-only aggregates (the reports endpoints require the viewReports gate).
  const membershipQuery = useQuery({
    queryKey: ["reports", "membership", "dashboard"],
    enabled: seesReports,
    queryFn: async (): Promise<MembershipSummary> => {
      const { data, error } = await client.GET("/v1/reports/membership", {
        params: { query: { per_page: 1 } as never },
      });
      if (error) throw new Error("The membership report could not be loaded.");
      const meta = (data as unknown as { meta?: Partial<MembershipSummary> } | undefined)?.meta;
      return { houses: meta?.houses ?? [] };
    },
  });

  const turnoutQuery = useQuery({
    queryKey: ["reports", "attendance", "dashboard"],
    enabled: seesReports,
    queryFn: async (): Promise<TurnoutReport> => {
      const { data, error } = await client.GET("/v1/reports/attendance", {
        params: { query: {} as never },
      });
      if (error) throw new Error("The attendance report could not be loaded.");
      // ApiResponse::ok wraps the report body in `data`.
      const body = (data as unknown as { data?: Partial<TurnoutReport> } | undefined)?.data;
      return {
        summary: body?.summary ?? { events: 0, records: 0 },
        per_house: body?.per_house ?? [],
      };
    },
  });

  // Pending self-registrations awaiting approval (D-08): admin only.
  const pendingQuery = useQuery({
    queryKey: ["users", "pending-count"],
    enabled: role === "admin",
    queryFn: async (): Promise<number> => {
      const { data, error } = await client.GET("/v1/users", {
        params: { query: { account_status: "pending", per_page: 1 } as never },
      });
      if (error) throw new Error("Pending accounts could not be counted.");
      return (data as { meta?: { total?: number } } | undefined)?.meta?.total ?? 0;
    },
  });

  const headline = rankingsQuery.data ? standingsHeadline(rankingsQuery.data) : null;
  const members = membershipQuery.data
    ? Object.fromEntries(membershipQuery.data.houses.map((h) => [h.house_id, h.members]))
    : undefined;
  const pending = pendingQuery.data ?? 0;
  const isRefreshing = [rankingsQuery, liveQuery, upcomingQuery, ledgerQuery].some(
    (query) => query.isFetching,
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[1.75rem] font-bold leading-[1.1] sm:text-[2.25rem]">
            {headline ? (
              <>
                <span className="sr-only">Dashboard: </span>
                {headline.title}
              </>
            ) : (
              "Dashboard"
            )}
          </h1>
          {headline?.detail && (
            <p className="mt-1.5 text-[1.0625rem] text-muted-foreground">{headline.detail}</p>
          )}
          {role === "admin" && pending > 0 && (
            <Link
              to="/users"
              className="mt-2 inline-flex rounded-md bg-warning-wash px-2.5 py-1 text-sm font-semibold text-warning underline-offset-4 hover:underline"
            >
              {`${pending} ${pending === 1 ? "account" : "accounts"} waiting for approval`}
            </Link>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <nav aria-label="Quick actions" className="flex flex-wrap gap-2">
            <Link
              to="/announcements"
              className={cn(buttonLink, "border border-line-strong bg-card hover:bg-accent")}
            >
              Announcements
            </Link>
            <Link
              to="/points"
              className={cn(buttonLink, "bg-primary text-primary-foreground hover:bg-primary/90")}
            >
              Points ledger
            </Link>
          </nav>
          <IconButton
            label="Refresh dashboard"
            icon={RefreshCw}
            busy={isRefreshing}
            onClick={() => queryClient.invalidateQueries()}
          />
        </div>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <DataState
          query={rankingsQuery}
          empty={(rows) => rows.length === 0}
          emptyHint="Standings appear once houses exist."
          skeleton={<Skeleton className="h-96 w-full" />}
          render={(rows) => <HouseStandards rows={rows} members={members} />}
        />

        <div className="grid grid-cols-1 gap-4">
          <section
            aria-label="Happening now"
            className="rounded-panel bg-field px-5 py-4 text-field-ink"
          >
            <p className="flex items-center gap-2 text-sm font-bold text-cisc-yellow">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-cisc-yellow" />
              Happening now
            </p>
            {liveQuery.isPending ? (
              <p className="mt-3 text-field-dim">Checking for live events…</p>
            ) : liveQuery.isError ? (
              <p className="mt-3 text-field-dim">Live events could not be loaded.</p>
            ) : !live ? (
              <p className="mt-3 text-field-dim">No event is running right now.</p>
            ) : (
              <>
                <h2 className="mt-2 text-2xl">{live.title}</h2>
                <p className="text-field-dim">
                  {live.venue_name}
                  {live.ends_at ? `, until ${formatTime(live.ends_at)}` : ""}
                </p>
                <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
                  {liveCountQuery.data != null && (
                    <p className="text-field-dim">
                      <span className="block font-display text-[2.75rem] font-bold leading-none text-white">
                        {liveCountQuery.data}
                      </span>
                      checked in
                    </p>
                  )}
                  <Link
                    to={role === "student" ? `/check-in?event=${live.id}` : "/events"}
                    className={cn(
                      buttonLink,
                      "ml-auto bg-cisc-yellow text-field hover:bg-cisc-yellow/90 focus-visible:outline-white",
                    )}
                  >
                    {role === "student" ? "Check in to this event" : "Open events"}
                  </Link>
                </div>
              </>
            )}
          </section>

          <Panel title="Coming up" link={{ to: "/events", label: "All events" }}>
            <DataState
              query={upcomingQuery}
              empty={(rows) => rows.length === 0}
              emptyHint="Nothing scheduled yet. Published events appear here."
              render={(rows) => (
                <ol className="agenda">
                  {rows.map((event) => (
                    <li key={event.id}>
                      <span className="agenda-date">
                        {formatDay(event.starts_at)}
                        <span>{formatMonth(event.starts_at)}</span>
                      </span>
                      <span aria-hidden="true" className="agenda-line" />
                      <span className="min-w-0">
                        <span className="block font-semibold">{event.title}</span>
                        <span className="block text-sm text-muted-foreground">
                          {formatTime(event.starts_at)}
                          {event.venue_name ? `, ${event.venue_name}` : ""}
                        </span>
                        {event.houses && event.houses.length > 0 && (
                          <span className="mt-1 flex items-center gap-1.5">
                            {event.houses.map((house) => (
                              <span
                                key={house.id}
                                aria-hidden="true"
                                className="h-2 w-2 rotate-45"
                                style={{
                                  backgroundColor:
                                    houseBrand(house.name)?.colorVar ?? "var(--primary)",
                                }}
                              />
                            ))}
                            <span className="sr-only">
                              Houses: {event.houses.map((house) => house.name).join(", ")}
                            </span>
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            />
          </Panel>
        </div>
      </div>

      <div
        className={cn(
          "grid grid-cols-1 items-start gap-6",
          seesReports && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]",
        )}
      >
        {seesReports && (
          <Panel title="Turnout, last 30 days" link={{ to: "/reports", label: "Attendance report" }}>
            <DataState
              query={turnoutQuery}
              empty={(d) => d.summary.records === 0}
              emptyHint="No check-ins were recorded in the last 30 days."
              skeleton={<Skeleton className="h-40 w-full" />}
              render={(d) => <Turnout report={d} />}
            />
          </Panel>
        )}

        <Panel title="Latest point entries" link={{ to: "/points", label: "Open the ledger" }}>
          <DataState
            query={ledgerQuery}
            empty={(rows) => rows.length === 0}
            emptyHint="No points have been awarded yet."
            render={(rows) => (
              <ul className="divide-y divide-border">
                {rows.map((entry) => (
                  <li
                    key={entry.id}
                    className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-0.5 py-2.5 sm:grid-cols-[4rem_6rem_1fr_auto]"
                  >
                    <span className="text-sm text-ink-subtle max-sm:order-3">
                      {formatMonth(entry.awarded_at)} {formatDay(entry.awarded_at)}
                    </span>
                    <span className="max-sm:order-1">
                      {entry.house && <HouseBadge name={entry.house.name} />}
                    </span>
                    <span
                      className={cn(
                        "max-sm:order-4 max-sm:col-span-2",
                        entry.voided_at && "line-through",
                      )}
                    >
                      {entry.remarks}
                      {entry.voided_at && <span className="sr-only"> (voided)</span>}
                    </span>
                    <span
                      className={cn(
                        "text-right font-display text-lg font-bold max-sm:order-2",
                        entry.points < 0 ? "text-destructive" : "text-primary",
                        entry.voided_at && "text-ink-subtle line-through",
                      )}
                    >
                      {entry.points < 0 ? `−${Math.abs(entry.points)}` : `+${entry.points}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          />
        </Panel>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <Panel title="Announcements" link={{ to: "/announcements", label: "All announcements" }}>
          <DataState
            query={announcementsQuery}
            empty={(rows) => rows.length === 0}
            emptyHint="Nothing has been published to your audience yet."
            skeleton={<Skeleton className="h-24 w-full" />}
            render={(rows) => (
              <ul className="divide-y divide-border">
                {rows.map((announcement) => (
                  <li key={announcement.id} className="py-3">
                    <p className="font-semibold">{announcement.title}</p>
                    {announcement.body && (
                      <p className="mt-0.5 line-clamp-2 text-[0.9375rem] text-muted-foreground">
                        {announcement.body}
                      </p>
                    )}
                    <p className="mt-1 text-[13px] text-ink-subtle">
                      {announcement.house ? `${announcement.house.name} House` : "All houses"}
                      {announcement.is_pinned ? ", pinned" : ""}
                      {announcement.published_at
                        ? `, ${formatRelative(announcement.published_at)}`
                        : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          />
        </Panel>

        <Panel title="Your inbox" link={{ to: "/notifications", label: "Open inbox" }}>
          <DataState
            query={notificationsQuery}
            empty={(data) => data.rows.length === 0}
            render={(data) => (
              <ul className="divide-y divide-border">
                {data.rows.map((notification) => (
                  <li key={notification.id} className="flex items-start gap-3 py-3">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-2 h-2 w-2 shrink-0 rounded-full",
                        notification.is_read ? "bg-line-strong" : "bg-primary",
                      )}
                    />
                    <div className="min-w-0">
                      <p
                        className={cn(
                          "truncate",
                          notification.is_read ? "text-muted-foreground" : "font-semibold",
                        )}
                      >
                        {notification.title}
                      </p>
                      <p className="text-[13px] text-ink-subtle">
                        {formatRelative(notification.scheduled_for ?? notification.created_at)}
                        {notification.is_read ? "" : ", unread"}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          />
        </Panel>
      </div>
    </div>
  );
}

/** Check-ins split by house: one bar, so the shares are compared directly. */
function Turnout({ report }: { report: TurnoutReport }) {
  const houses = [...report.per_house].sort((a, b) => b.records - a.records);
  const color = (name: string) => houseBrand(name)?.colorVar ?? "var(--primary)";

  return (
    <div className="pb-2">
      <p className="text-[0.9375rem] text-muted-foreground">
        <span className="mr-1.5 font-display text-[2.5rem] font-bold leading-none text-foreground">
          {report.summary.records.toLocaleString("en-US")}
        </span>
        check-ins across {report.summary.events}{" "}
        {report.summary.events === 1 ? "event" : "events"}
      </p>
      <div aria-hidden="true" className="mt-4 flex h-8 gap-[3px]">
        {houses.map((house) => (
          <span
            key={house.house_id}
            className="rounded-[3px]"
            style={{ flexGrow: house.records, backgroundColor: color(house.name) }}
          />
        ))}
      </div>
      <ul className="mt-3 space-y-1.5">
        {houses.map((house) => (
          <li key={house.house_id} className="flex items-center justify-between gap-3">
            <HouseBadge name={house.name} />
            <span className="font-semibold">{house.records}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
